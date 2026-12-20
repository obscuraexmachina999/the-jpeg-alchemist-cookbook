"""Row-level security and database rule tests for supabase/schema.sql.

Run with tests/db/run.sh, which builds throwaway databases. Never point this at
a real project: it creates and deletes users and content.
"""
import os, subprocess, sys
DB = sys.argv[1] if len(sys.argv) > 1 else 't'
HOST = os.environ.get('PGHOST', '/var/lib/postgresql')
A='11111111-1111-1111-1111-111111111111'; B='22222222-2222-2222-2222-222222222222'; ADM='33333333-3333-3333-3333-333333333333'
def run(sql, role='postgres', uid=None):
    pre = '' if role=='postgres' else f"set role {role}; set request.jwt.claim.sub = '{uid or ''}';"
    p = subprocess.run(['psql','-h',HOST,'-U','postgres','-d',DB,'-qtA','-v','ON_ERROR_STOP=1','-f','-'], input=pre+sql, capture_output=True, text=True)
    out = p.stdout.strip().splitlines()
    return p.returncode == 0, (out[-1] if out else ''), p.stderr.strip()
fails = 0
def t(desc, sql, role='postgres', uid=None, ok=True, val=None, err=None):
    global fails
    good, out, e = run(sql, role, uid)
    passed = (good == ok) and (val is None or out == str(val)) and (err is None or err in e)
    if not passed: fails += 1
    print(('PASS ' if passed else 'FAIL ') + desc + ('' if passed else f'  -> ok={good} out={out!r} err={e[:200]!r}'))
# sign-ups
t('signup creates profile', f"insert into auth.users (id,email,raw_user_meta_data) values ('{A}','a@x','{{\"username\":\"alice\",\"accepted_terms\":\"true\",\"terms_version\":\"2026-12-17\"}}'); select username from profiles where id='{A}'", val='alice')
t('duplicate username gets suffix', f"insert into auth.users (id,email,raw_user_meta_data) values ('{B}','b@x','{{\"username\":\"Alice\"}}'); select username from profiles where id='{B}'", val='Alice_1')
t('bad username falls back', f"insert into auth.users (id,email,raw_user_meta_data) values ('{ADM}','c@x','{{\"username\":\"x y\"}}'); select username like 'user_%' from profiles where id='{ADM}'", val='t')
t('terms consent recorded', f"select accepted_terms_at is not null from profiles where id='{A}'", val='t')
run(f"update profiles set is_admin=true, username='mod' where id='{ADM}'")
# terms: posting needs the current terms accepted (B and the admin signed up without them)
t('terms: member without current terms cannot post', "insert into forum_threads (category_id,title,body) values ('general','No terms','x')", 'authenticated', B, ok=False, err='row-level security')
t('terms: unsupported version refused', "select accept_terms('1999-01-01')", 'authenticated', B, ok=False, err='Unsupported terms version')
t('terms: anon cannot accept terms', "select accept_terms('2026-12-17')", 'anon', ok=False, err='permission denied')
t('terms: member accepts current terms', "select accept_terms('2026-12-17'); select terms_version from my_terms()", 'authenticated', B, val='2026-12-17')
run(f"set role authenticated; set request.jwt.claim.sub = '{ADM}'; select accept_terms('2026-12-17')")
# profiles
t('anon can read profiles', "select count(*) from profiles", 'anon', val=3)
t('anon cannot read consent columns', "select accepted_terms_at from profiles", 'anon', ok=False, err='permission denied')
t('user edits own bio', f"update profiles set bio='hi', theme='velvia' where id='{A}' returning bio", 'authenticated', A, val='hi')
t('user cannot edit other profile', f"update profiles set bio='hacked' where id='{B}' returning id", 'authenticated', A, val='')
t('user cannot make self admin', f"update profiles set is_admin=true where id='{A}'", 'authenticated', A, ok=False, err='permission denied')
t('user cannot unban self', f"update profiles set is_banned=false where id='{A}'", 'authenticated', A, ok=False, err='permission denied')
t('bad theme rejected', f"update profiles set theme='neon' where id='{A}'", 'authenticated', A, ok=False, err='check')
t('my_terms works', "select terms_version from my_terms()", 'authenticated', A, val='2026-12-17')
# links
t('add link', "insert into profile_links (label,url) values ('Instagram','https://instagram.com/alice') returning label", 'authenticated', A, val='Instagram')
t('link owner forced to self', f"select user_id from profile_links limit 1", 'anon', val=A)
t('javascript: url rejected', "insert into profile_links (label,url) values ('x','javascript:alert(1)')", 'authenticated', A, ok=False, err='check')
t('cannot delete others link', "delete from profile_links returning id", 'authenticated', B, val='')
t('anon cannot add link', "insert into profile_links (label,url) values ('x','https://x.y')", 'anon', ok=False)
# user_data
t('read own sync row', f"select count(*) from user_data", 'authenticated', A, val=1)
t('update own sync', """update user_data set favourites='["provia-base"]' returning favourites::text""", 'authenticated', A, val='["provia-base"]')
# compare-and-swap sync (Codex): a write names the revision it read; updated_at moves on every write
REV = run(f"select updated_at from user_data where user_id='{A}'")[1]
t('sync: write against the current revision succeeds', f"""update user_data set favourites='["cas-1"]' where user_id='{A}' and updated_at='{REV}' returning favourites::text""", 'authenticated', A, val='["cas-1"]')
t('sync: revision changes after a write', f"select updated_at <> '{REV}' from user_data where user_id='{A}'", 'authenticated', A, val='t')
t('sync: write against a stale revision changes nothing', f"""update user_data set favourites='["stale"]' where user_id='{A}' and updated_at='{REV}' returning 1""", 'authenticated', A, val='')
t('sync: duplicate first insert refused', f"insert into user_data (user_id) values ('{A}')", 'authenticated', A, ok=False, err='duplicate')
t('cannot see others sync', f"select count(*) from user_data where user_id='{A}'", 'authenticated', B, val=0)
t('anon cannot read sync', "select count(*) from user_data", 'anon', ok=False, err='permission denied')
# forum
t('anon reads categories', "select count(*) from forum_categories", 'anon', val=7)
t('user starts thread', "insert into forum_threads (category_id,title,body,place_name) values ('places','Sunrise at the lake','Great light at 6am','Lake X') returning title", 'authenticated', A, val='Sunrise at the lake')
t('author stamped server-side', f"select author_id from forum_threads", 'anon', val=A)
t('cannot spoof author', f"insert into forum_threads (category_id,title,body,author_id) values ('general','Spoof','x','{B}')", 'authenticated', A, ok=False, err='permission denied')
t('rate limit on threads', "insert into forum_threads (category_id,title,body) values ('general','Second','x')", 'authenticated', A, ok=False, err='too fast')
t('non-admin cannot post announcement', "insert into forum_threads (category_id,title,body) values ('announcements','Hi all','x')", 'authenticated', B, ok=False, err='row-level security')
t('admin can post announcement', "insert into forum_threads (category_id,title,body) values ('announcements','Welcome','x') returning title", 'authenticated', ADM, val='Welcome')
TH = run("select id from forum_threads where title='Sunrise at the lake'")[1]
t('reply', f"insert into forum_posts (thread_id,body) values ('{TH}','Nice spot') returning body", 'authenticated', B, val='Nice spot')
t('reply count updated', f"select reply_count from forum_threads where id='{TH}'", 'anon', val=1)
t('user cannot hide thread directly', f"update forum_threads set is_hidden=true where id='{TH}'", 'authenticated', A, ok=False, err='permission denied')
t('user cannot moderate', f"select moderate('thread','{TH}','lock')", 'authenticated', A, ok=False, err='Not allowed')
t('admin locks thread', f"select moderate('thread','{TH}','lock'); select is_locked from forum_threads where id='{TH}'", 'authenticated', ADM, val='t')
run("set session_replication_role = replica; update forum_posts set created_at = now() - interval '1 hour'")
t('no replies to locked thread', f"insert into forum_posts (thread_id,body) values ('{TH}','again')", 'authenticated', B, ok=False, err='row-level security')
t('edit own thread title sets edited_at', f"select moderate('thread','{TH}','unlock')", 'authenticated', ADM)
t('  ...', f"update forum_threads set title='Sunrise at Lake X' where id='{TH}' returning edited_at is not null", 'authenticated', A, val='t')
t('cannot edit others thread', f"update forum_threads set title='pwned' where id='{TH}' returning id", 'authenticated', B, val='')
t('admin hides thread', f"select moderate('thread','{TH}','hide')", 'authenticated', ADM)
t('hidden thread invisible to anon', f"select count(*) from forum_threads where id='{TH}'", 'anon', val=0)
t('hidden thread visible to author', f"select count(*) from forum_threads where id='{TH}'", 'authenticated', A, val=1)
run(f"select 1"); t('unhide', f"select moderate('thread','{TH}','unhide')", 'authenticated', ADM)
# feed
t('post image', "insert into feed_posts (caption,images,recipe_name) values ('Golden hour','{\"11111111-1111-1111-1111-111111111111/feed/a.jpg\"}','Kodak Gold 200') returning caption", 'authenticated', A, val='Golden hour')
t('post needs an image', "insert into feed_posts (caption,images) values ('x','{}')", 'authenticated', B, ok=False, err='check')
P = run("select id from feed_posts limit 1")[1]
t('like', f"insert into feed_likes (post_id) values ('{P}')", 'authenticated', B)
t('like count', f"select like_count from feed_posts where id='{P}'", 'anon', val=1)
t('cannot like twice', f"insert into feed_likes (post_id) values ('{P}')", 'authenticated', B, ok=False, err='duplicate')
t('comment', f"insert into feed_comments (post_id,body) values ('{P}','Lovely') returning body", 'authenticated', B, val='Lovely')
t('comment count', f"select comment_count from feed_posts where id='{P}'", 'anon', val=1)
t('like/comment did not mark post edited', f"select edited_at is null from feed_posts where id='{P}'", 'anon', val='t')
t('post owner deletes comment on own post', f"delete from feed_comments where post_id='{P}' returning body", 'authenticated', A, val='Lovely')
t('cannot fake like_count', f"update feed_posts set like_count=999 where id='{P}'", 'authenticated', A, ok=False, err='permission denied')
# shared recipes
t('share recipe', """insert into shared_recipes (source_id,name,film_simulation,recipe) values ('my-look','My Look','Provia','{"name":"My Look"}') returning name""", 'authenticated', A, val='My Look')
t('anon sees shared', "select count(*) from shared_recipes", 'anon', val=1)
t('cannot delete others recipe', "delete from shared_recipes returning id", 'authenticated', B, val='')
# thumbs up
C = run("insert into feed_comments (post_id,body,author_id) values ((select id from feed_posts limit 1),'Thumbs target','%s') returning id" % B)[1]
R = run("select id from shared_recipes limit 1")[1]
t('thumbs up a thread', f"insert into thumbs (target_type,target_id) values ('thread','{TH}')", 'authenticated', B)
t('thread thumbs_count', f"select thumbs_count from forum_threads where id='{TH}'", 'anon', val=1)
t('thumbs up own thread allowed', f"insert into thumbs (target_type,target_id) values ('thread','{TH}')", 'authenticated', A)
t('thread thumbs_count 2', f"select thumbs_count from forum_threads where id='{TH}'", 'anon', val=2)
t('cannot thumbs up twice', f"insert into thumbs (target_type,target_id) values ('thread','{TH}')", 'authenticated', B, ok=False, err='duplicate')
t('thumbs up a reply', f"insert into thumbs (target_type,target_id) values ('reply',(select id from forum_posts limit 1)) ", 'authenticated', A)
t('reply thumbs_count', "select thumbs_count from forum_posts limit 1", 'anon', val=1)
t('thumbs up a comment', f"insert into thumbs (target_type,target_id) values ('comment','{C}')", 'authenticated', A)
t('comment thumbs_count', f"select thumbs_count from feed_comments where id='{C}'", 'anon', val=1)
t('thumbs up a shared recipe', f"insert into thumbs (target_type,target_id) values ('recipe','{R}')", 'authenticated', B)
t('recipe thumbs_count', f"select thumbs_count from shared_recipes where id='{R}'", 'anon', val=1)
t('anon cannot thumbs up', f"insert into thumbs (target_type,target_id) values ('recipe','{R}')", 'anon', ok=False, err='permission denied')
t('cannot thumbs up something that does not exist', "insert into thumbs (target_type,target_id) values ('thread','99999999-9999-9999-9999-999999999999')", 'authenticated', A, ok=False, err='row-level security')
t('cannot use unknown type', f"insert into thumbs (target_type,target_id) values ('profile','{A}')", 'authenticated', A, ok=False)
t('cannot spoof thumbs user', f"insert into thumbs (target_type,target_id,user_id) values ('comment','{C}','{ADM}')", 'authenticated', B, ok=False, err='permission denied')
t('cannot fake thumbs_count', f"update forum_threads set thumbs_count=999 where id='{TH}'", 'authenticated', A, ok=False, err='permission denied')
t('cannot take back others thumbs', f"delete from thumbs where user_id='{A}' returning target_id", 'authenticated', B, val='')
t('take back own thumbs up', f"delete from thumbs where target_type='thread' and target_id='{TH}' returning target_id", 'authenticated', B, val=TH)
t('count drops', f"select thumbs_count from forum_threads where id='{TH}'", 'anon', val=1)
t('anon sees who gave thumbs up', "select count(*) >= 1 from thumbs", 'anon', val='t')
run(f"select 1")
t('hide comment', f"select moderate('comment','{C}','hide')", 'authenticated', ADM)
t('cannot thumbs up hidden comment', f"insert into thumbs (target_type,target_id) values ('comment','{C}')", 'authenticated', B, ok=False, err='row-level security')
t('deleting comment removes its thumbs', f"delete from feed_comments where id='{C}'; select count(*) from thumbs where target_id='{C}'", val=0)
# bans
t('admin bans B', f"select moderate('profile','{B}','ban')", 'authenticated', ADM)
run("set session_replication_role = replica; update forum_threads set created_at = now() - interval '1 hour'; update feed_posts set created_at = now() - interval '1 hour'")
t('banned user cannot post', "insert into forum_threads (category_id,title,body) values ('general','Spam','x')", 'authenticated', B, ok=False, err='row-level security')
t('banned user cannot upload', f"insert into storage.objects (bucket_id,name) values ('media','{B}/x.jpg')", 'authenticated', B, ok=False)
# storage
# Uploads go through the media-upload gateway (service key), never straight to storage.
t('storage: direct upload to own folder refused (gateway only)', f"insert into storage.objects (bucket_id,name) values ('media','{A}/feed/1.jpg')", 'authenticated', A, ok=False, err='row-level security')
t('storage: visitors cannot upload', f"insert into storage.objects (bucket_id,name) values ('media','{A}/feed/2.jpg')", 'anon', ok=False, err='row-level security')
run(f"insert into storage.objects (bucket_id,name,owner) values ('media','{A}/feed/1.jpg','{A}')")   # as the gateway would
t('cannot upload to others folder', f"insert into storage.objects (bucket_id,name) values ('media','{ADM}/x.jpg')", 'authenticated', A, ok=False, err='row-level security')
# reports
t('file report', f"insert into reports (target_type,target_id,reason) values ('post','{P}','spam')", 'authenticated', A)
t('user cannot read reports', "select count(*) from reports", 'authenticated', A, val=0)
t('admin reads reports', "select count(*) from reports", 'authenticated', ADM, val=1)
# ── Pre-production hardening regressions ──
import json, os
OTHER = run("select gen_random_uuid()")[1]
EXT = 'https://tracker.example/pixel.gif'
# media ownership
t('avatar: external URL rejected', f"update profiles set avatar_path='{EXT}' where id='{A}'", 'authenticated', A, ok=False, err='media reference')
t('avatar: other member\'s file rejected', f"update profiles set avatar_path='{ADM}/avatar/x.jpg' where id='{A}'", 'authenticated', A, ok=False, err='media reference')
t('avatar: path traversal rejected', f"update profiles set avatar_path='{A}/avatar/../../{ADM}/x.jpg' where id='{A}'", 'authenticated', A, ok=False, err='media reference')
t('avatar: wrong folder rejected', f"update profiles set banner_path='{A}/feed/x.jpg' where id='{A}'", 'authenticated', A, ok=False, err='row-level security')
t('avatar: own file accepted', f"update profiles set avatar_path='{A}/avatar/abc-123.jpg' where id='{A}' returning avatar_path", 'authenticated', A, val=f'{A}/avatar/abc-123.jpg')
run("set session_replication_role = replica; update feed_posts set created_at = now() - interval '1 hour'")
t('feed: external image rejected', f"insert into feed_posts (images) values ('{{{EXT}}}')", 'authenticated', A, ok=False, err='media reference')
t('feed: other member\'s image rejected', f"insert into feed_posts (images) values ('{{{ADM}/feed/x.jpg}}')", 'authenticated', A, ok=False, err='media reference')
t('storage: unknown folder rejected', f"insert into storage.objects (bucket_id,name) values ('media','{A}/other/x.jpg')", 'authenticated', A, ok=False, err='row-level security')
t('storage: members cannot move a file out of the upload folders', f"update storage.objects set name='{A}/other/1.jpg' where name='{A}/feed/1.jpg' returning name", 'authenticated', A, val='')
t('storage: members cannot replace files (gateway only)', f"update storage.objects set owner=owner where name='{A}/feed/1.jpg' returning name", 'authenticated', A, val='')
t('storage: bucket is private', "select public from storage.buckets where id='media'", val='f')
# suspended member (B is banned above)
run(f"set session_replication_role = replica; insert into profile_links (user_id,label,url) values ('{B}','Site','https://b.example')")
t('setup: suspended member has a link', f"select count(*) from profile_links where user_id='{B}'", val=1)
run(f"insert into storage.objects (bucket_id,name,owner) values ('media','{B}/feed/z.jpg','{B}')")
t('banned: cannot edit bio', f"update profiles set bio='spam' where id='{B}' returning id", 'authenticated', B, val='')
t('banned: cannot edit links', f"update profile_links set url='https://spam.example' where user_id='{B}' returning id", 'authenticated', B, val='')
t('banned: cannot replace stored files', f"update storage.objects set owner=owner where name like '{B}/%' returning name", 'authenticated', B, val='')
t('banned: can still delete own links', f"delete from profile_links where user_id='{B}' returning label", 'authenticated', B, val='Site')
# server-side recipe validation (edits are not rate limited)
RID = run(f"select id from shared_recipes where author_id='{A}' limit 1")[1]
def recipe(extra): return "update shared_recipes set recipe = '" + json.dumps({"name": "My Look", **extra}).replace("'", "''") + f"'::jsonb where id='{RID}' returning name"
t('recipe: javascript: credit link rejected', recipe({"creditUrl": "javascript:alert(1)"}), 'authenticated', A, ok=False, err='shared_recipes_valid')
t('recipe: rating that is not a number rejected', recipe({"ratings": [["Street", "\"><img src=x onerror=alert(1)>"]]}), 'authenticated', A, ok=False, err='shared_recipes_valid')
t('recipe: rating out of range rejected', recipe({"ratings": [["Street", -3]]}), 'authenticated', A, ok=False, err='shared_recipes_valid')
t('recipe: malformed ratings rejected', recipe({"lighting": "Golden hour"}), 'authenticated', A, ok=False, err='shared_recipes_valid')
t('recipe: unknown field rejected', recipe({"onload": "x"}), 'authenticated', A, ok=False, err='shared_recipes_valid')
t('recipe: setting out of range rejected', recipe({"highlight": 99}), 'authenticated', A, ok=False, err='shared_recipes_valid')
t('recipe: wrong type rejected', recipe({"cameras": "X-T5"}), 'authenticated', A, ok=False, err='shared_recipes_valid')
t('recipe: image from another member rejected', recipe({"image": f"https://p.supabase.co/storage/v1/object/public/media/{ADM}/recipes/x.jpg"}), 'authenticated', A, ok=False, err='shared_recipes_valid')
t('recipe: external image rejected', recipe({"image": EXT}), 'authenticated', A, ok=False, err='shared_recipes_valid')
t('recipe: empty name rejected', "update shared_recipes set recipe = '{\"name\":\"\"}'::jsonb where id='" + RID + "'", 'authenticated', A, ok=False, err='shared_recipes_valid')
t('recipe: full valid recipe accepted', recipe({"filmSimulation": "Classic Chrome", "cameras": ["X-T5"], "highlight": -1.5, "clarity": -2,
   "creditUrl": "https://example.com/recipe", "ratings": [["Street", 5]], "image": f"https://p.supabase.co/storage/v1/object/public/media/{A}/recipes/abc.jpg",
   "photos": [f"https://p.supabase.co/storage/v1/object/public/media/{A}/recipes/def.jpg"], "updatedAt": 1797000000000}), 'authenticated', A, val='My Look')
BUILTIN = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'builtin-recipes.json')).read().replace("'", "''")
t('recipe: every built-in recipe passes validation', f"select count(*) filter (where not valid_recipe(x, '{A}')) from jsonb_array_elements('{BUILTIN}'::jsonb) x", val=0)
# reports
t('reports: same open report twice rejected', f"insert into reports (target_type,target_id,reason) values ('post','{P}','spam')", 'authenticated', A, ok=False, err='already reported')
for i in range(4): run(f"set role authenticated; set request.jwt.claim.sub = '{A}'; insert into reports (target_type,target_id,reason) values ('post',gen_random_uuid(),'spam')")
t('reports: 6th report in 10 minutes rejected', f"insert into reports (target_type,target_id,reason) values ('post','{OTHER}','spam')", 'authenticated', A, ok=False, err='a lot of reports')
# size caps
t('sync: oversized favourites rejected', f"update user_data set favourites = (select jsonb_agg(md5(i::text)) from generate_series(1,5000) i) where user_id='{A}'", 'authenticated', A, ok=False, err='user_data_sizes')
# hidden thread hides its replies; locked thread blocks reply edits
run(f"set session_replication_role = replica; update forum_posts set created_at = now() - interval '1 hour'; update forum_threads set created_at = now() - interval '1 hour'")
TH2 = run(f"select id from forum_threads where title like 'Sunrise%'")[1]
MYREPLY = run(f"set role authenticated; set request.jwt.claim.sub = '{A}'; insert into forum_posts (thread_id,body) values ('{TH2}','My own reply') returning id")[1]
t('setup: hide thread', f"select moderate('thread','{TH2}','hide')", 'authenticated', ADM)
t('hidden thread: replies hidden from visitors', f"select count(*) from forum_posts where thread_id='{TH2}'", 'anon', val=0)
t('hidden thread: replies still visible to admins', f"select count(*) > 0 from forum_posts where thread_id='{TH2}'", 'authenticated', ADM, val='t')
t('hidden thread: its 📸 hidden from visitors', f"select count(*) from thumbs where target_type='thread' and target_id='{TH2}'", 'anon', val=0)
t('hidden thread: its 📸 visible to admins', f"select count(*) > 0 from thumbs where target_type='thread' and target_id='{TH2}'", 'authenticated', ADM, val='t')
t('hidden thread: own reply can\'t be edited', f"update forum_posts set body='edited while hidden' where id='{MYREPLY}' returning id", 'authenticated', A, val='')
run(f"set role authenticated; set request.jwt.claim.sub = '{ADM}'; select moderate('thread','{TH2}','unhide'); select moderate('thread','{TH2}','lock')")
t('locked thread: own reply can\'t be edited', f"update forum_posts set body='changed' where id='{MYREPLY}' returning id", 'authenticated', A, val='')
run(f"set role authenticated; set request.jwt.claim.sub = '{ADM}'; select moderate('thread','{TH2}','unlock')")
t('unlocked thread: own reply can be edited', f"update forum_posts set body='changed' where id='{MYREPLY}' returning body", 'authenticated', A, val='changed')
# hidden post comments and likes
run(f"set role authenticated; set request.jwt.claim.sub = '{ADM}'; select moderate('post','{P}','hide')")
t('hidden post: comments hidden from visitors', f"select count(*) from feed_comments where post_id='{P}'", 'anon', val=0)
t('hidden post: cannot be liked', f"insert into feed_likes (post_id) values ('{P}')", 'authenticated', ADM, ok=False, err='row-level security')
t('hidden post: likes hidden from visitors', f"select count(*) from feed_likes where post_id='{P}'", 'anon', val=0)
t('hidden post: likes hidden from members', f"select count(*) from feed_likes where post_id='{P}'", 'authenticated', A, val=0)
t('hidden post: likes still visible to admins', f"select count(*) from feed_likes where post_id='{P}'", 'authenticated', ADM, val=1)
run(f"set role authenticated; set request.jwt.claim.sub = '{ADM}'; select moderate('post','{P}','unhide')")
# admin limits
run(f"update profiles set is_admin = true where id='{A}'")
t('admins cannot suspend other admins', f"select moderate('profile','{A}','ban')", 'authenticated', ADM, ok=False, err='can\'t be suspended')
run(f"update profiles set is_admin = false where id='{A}'")
run(f"set role authenticated; set request.jwt.claim.sub = '{ADM}'; select moderate('profile','{ADM}','ban')")
t('admins cannot suspend themselves', f"select is_banned from profiles where id='{ADM}'", val='f')
run(f"update profiles set is_banned = true where id='{ADM}'")
t('banned admin loses moderation', f"select moderate('thread','{TH2}','lock')", 'authenticated', ADM, ok=False, err='Not allowed')
t('banned admin no longer reads hidden content', f"select is_admin()", 'authenticated', ADM, val='f')
run(f"update profiles set is_banned = false where id='{ADM}'")
t('non-admin cannot make anyone admin via profile update', f"update profiles set is_admin=true where id='{A}'", 'authenticated', A, ok=False, err='permission denied')
# private media: who can read (and so sign a URL for) a file
PIMG = run(f"select images[1] from feed_posts where id='{P}'")[1]
run(f"insert into storage.objects (bucket_id,name,owner) values ('media','{PIMG}','{A}'), ('media','{A}/feed/unposted.jpg','{A}'), ('media','{A}/avatar/me.jpg','{A}'), ('media','{A}/avatar/old.jpg','{A}'), ('media','{A}/recipes/r1.jpg','{A}')")
run(f"set session_replication_role = replica; update profiles set avatar_path='{A}/avatar/me.jpg' where id='{A}'; update shared_recipes set photos=array['{A}/recipes/r1.jpg'] where author_id='{A}'")
t('media: visitors see a visible post\'s image', f"select count(*) from storage.objects where name='{PIMG}'", 'anon', val=1)
t('media: visitors see a current avatar', f"select count(*) from storage.objects where name='{A}/avatar/me.jpg'", 'anon', val=1)
t('media: visitors see a shared recipe\'s photo', f"select count(*) from storage.objects where name='{A}/recipes/r1.jpg'", 'anon', val=1)
t('media: visitors cannot see an unposted upload', f"select count(*) from storage.objects where name='{A}/feed/unposted.jpg'", 'anon', val=0)
t('media: other members cannot see an unposted upload', f"select count(*) from storage.objects where name='{A}/feed/unposted.jpg'", 'authenticated', B, val=0)
t('media: visitors cannot see a replaced avatar', f"select count(*) from storage.objects where name='{A}/avatar/old.jpg'", 'anon', val=0)
t('media: owner sees all own files', f"select count(*) from storage.objects where name like '{A}/%'", 'authenticated', A, val=6)
t('media: visitors cannot list a member\'s private files', f"select count(*) from storage.objects where name like '{A}/%'", 'anon', val=3)
run(f"set role authenticated; set request.jwt.claim.sub = '{ADM}'; select moderate('post','{P}','hide')")
t('media: hidden post\'s image hidden from visitors', f"select count(*) from storage.objects where name='{PIMG}'", 'anon', val=0)
t('media: hidden post\'s image hidden from other members', f"select count(*) from storage.objects where name='{PIMG}'", 'authenticated', B, val=0)
t('media: hidden post\'s image visible to its owner', f"select count(*) from storage.objects where name='{PIMG}'", 'authenticated', A, val=1)
t('media: hidden post\'s image visible to admins', f"select count(*) from storage.objects where name='{PIMG}'", 'authenticated', ADM, val=1)
run(f"set role authenticated; set request.jwt.claim.sub = '{ADM}'; select moderate('post','{P}','unhide')")
t('media: unhidden post\'s image visible again', f"select count(*) from storage.objects where name='{PIMG}'", 'anon', val=1)
RIDA = run(f"select id from shared_recipes where author_id='{A}' limit 1")[1]
run(f"set role authenticated; set request.jwt.claim.sub = '{ADM}'; select moderate('recipe','{RIDA}','hide')")
t('media: hidden recipe\'s photo hidden from visitors', f"select count(*) from storage.objects where name='{A}/recipes/r1.jpg'", 'anon', val=0)
run(f"set role authenticated; set request.jwt.claim.sub = '{ADM}'; select moderate('recipe','{RIDA}','unhide')")
run(f"update profiles set is_banned = true where id='{ADM}'")
t('media: a banned admin loses access to hidden files', f"select count(*) from storage.objects where name='{A}/feed/unposted.jpg'", 'authenticated', ADM, val=0)
run(f"update profiles set is_banned = false where id='{ADM}'")
t('media: no path, no access', "select public.media_visible(null)", 'anon', val='f')
# ── Pre-staging hardening (202612220001) ──
SIGN = "set storage.operation = 'storage.object.sign'; "
SIGNMANY = "set storage.operation = 'storage.object.sign_many'; "
VIS = f"{A}/avatar/me.jpg"
for who, role, uid in [('visitors', 'anon', None), ('other members', 'authenticated', B), ('the owner', 'authenticated', A), ('admins', 'authenticated', ADM)]:
    t(f'signing: {who} cannot sign a file (one)', SIGN + f"select count(*) from storage.objects where name='{VIS}'", role, uid, val=0)
    t(f'signing: {who} cannot sign files (batch)', SIGNMANY + f"select count(*) from storage.objects where name='{VIS}'", role, uid, val=0)
t('signing: short operation name is refused too', "set storage.operation = 'object.sign'; " + f"select count(*) from storage.objects where name='{VIS}'", 'anon', val=0)
t('signing: visitors can still read a visible file with a session-less GET', "set storage.operation = 'storage.object.get_authenticated'; " + f"select count(*) from storage.objects where name='{VIS}'", 'anon', val=1)
t('signing: owner can still list own files', "set storage.operation = 'storage.object.list'; " + f"select count(*) from storage.objects where name like '{A}/%'", 'authenticated', A, val=6)
t('signing: owner can still delete own files (select side)', "set storage.operation = 'storage.object.delete_many'; " + f"select count(*) from storage.objects where name='{A}/feed/unposted.jpg'", 'authenticated', A, val=1)
PATHS = f"array['{VIS}','{A}/feed/unposted.jpg','{A}/avatar/old.jpg','{A}/recipes/r1.jpg']"
t('visible_many: visitors get only visible paths', f"select string_agg(x, ',' order by x) from media_visible_many({PATHS}) x", 'anon', val=f"{A}/avatar/me.jpg,{A}/recipes/r1.jpg")
t('visible_many: other members get only visible paths', f"select count(*) from media_visible_many({PATHS})", 'authenticated', B, val=2)
t('visible_many: owner gets all', f"select count(*) from media_visible_many({PATHS})", 'authenticated', A, val=4)
t('visible_many: admin gets all', f"select count(*) from media_visible_many({PATHS})", 'authenticated', ADM, val=4)
run(f"update profiles set is_banned = true where id='{ADM}'")
t('visible_many: banned admin gets only visible', f"select count(*) from media_visible_many({PATHS})", 'authenticated', ADM, val=2)
run(f"update profiles set is_banned = false where id='{ADM}'")
t('visible_many: more than 100 paths refused', "select count(*) from media_visible_many(array(select 'x/feed/' || i || '.jpg' from generate_series(1,101) i))", 'anon', ok=False, err='At most 100')
t('visible_many: null entries ignored', "select count(*) from media_visible_many(array[null]::text[])", 'anon', val=0)
t('api: media_public() not callable by clients', f"select public.media_public('{VIS}')", 'anon', ok=False, err='permission denied')
# quarantine bucket
D='44444444-4444-4444-4444-444444444444'; E='55555555-5555-5555-5555-555555555555'
run(f"insert into auth.users (id,email,raw_user_meta_data) values ('{D}','d@x','{{\"username\":\"dora\"}}'), ('{E}','e@x','{{\"username\":\"eve\"}}')")
run(f"insert into storage.objects (bucket_id,name,owner) values ('media-quarantine','{D}/feed/q1.jpg',null)")
t('quarantine: bucket is private', "select public from storage.buckets where id='media-quarantine'", val='f')
t('quarantine: owner can list own quarantined files', f"select count(*) from storage.objects where bucket_id='media-quarantine'", 'authenticated', D, val=1)
t('quarantine: owner cannot sign a quarantined file', SIGN + "select count(*) from storage.objects where bucket_id='media-quarantine'", 'authenticated', D, val=0)
t('quarantine: other members see nothing', "select count(*) from storage.objects where bucket_id='media-quarantine'", 'authenticated', E, val=0)
t('quarantine: visitors see nothing', "select count(*) from storage.objects where bucket_id='media-quarantine'", 'anon', val=0)
t('quarantine: admins see nothing (service only)', "select count(*) from storage.objects where bucket_id='media-quarantine'", 'authenticated', ADM, val=0)
t('quarantine: members cannot upload into it', f"insert into storage.objects (bucket_id,name) values ('media-quarantine','{D}/feed/x.jpg')", 'authenticated', D, ok=False, err='row-level security')
t('quarantine: other members cannot delete it', "delete from storage.objects where bucket_id='media-quarantine' returning name", 'authenticated', E, val='')
t('quarantine: account deletion refused while quarantined files remain', "select delete_my_account()", 'authenticated', D, ok=False, err='Uploaded files remain')
t('quarantine: owner deletes own quarantined file', "delete from storage.objects where bucket_id='media-quarantine' returning 1", 'authenticated', D, val=1)
# quotas: only the gateway (service_role) may reserve
for fn, args in [('media_reserve_upload', f"'{D}','{D}/feed/a.jpg',100"), ('media_commit_upload', f"'{D}/feed/a.jpg'"), ('media_release_upload', f"'{D}/feed/a.jpg'"), ('media_orphans', "interval '1 day', 10"), ('media_not_public', "10")]:
    t(f'api: {fn}() not callable by visitors', f"select * from public.{fn}({args})", 'anon', ok=False, err='permission denied')
    t(f'api: {fn}() not callable by members', f"select * from public.{fn}({args})", 'authenticated', D, ok=False, err='permission denied')
t('api: reservations table hidden from members', "select count(*) from media_upload_reservations", 'authenticated', D, ok=False, err='permission denied')
SR = 'service_role'
t('quota: first upload reserved', f"select media_reserve_upload('{D}','{D}/feed/a.jpg',1000)", SR, val='ok')
t('quota: path in another member\'s folder refused', f"select media_reserve_upload('{D}','{E}/feed/x.jpg',1000)", SR, ok=False, err='Invalid upload reservation')
t('quota: unknown folder refused', f"select media_reserve_upload('{D}','{D}/other/x.jpg',1000)", SR, ok=False, err='Invalid upload reservation')
t('quota: over 5 MB refused', f"select media_reserve_upload('{D}','{D}/feed/x.jpg',5242881)", SR, ok=False, err='Invalid upload reservation')
t('quota: release forgets a failed upload', f"select media_release_upload('{D}/feed/a.jpg'); select count(*) from media_upload_reservations where user_id='{D}'", SR, val=0)
for i in range(30): run(f"set role service_role; select media_reserve_upload('{D}','{D}/feed/h{i}.jpg',100)")
t('quota: 31st upload in an hour refused', f"select media_reserve_upload('{D}','{D}/feed/h31.jpg',100)", SR, val='per_hour')
run(f"update media_upload_reservations set created_at = now() - interval '2 hours', status = 'stored' where user_id='{D}'")
t('quota: hourly limit resets after an hour', f"select media_reserve_upload('{D}','{D}/feed/h32.jpg',100)", SR, val='ok')
run(f"insert into media_upload_reservations (path,user_id,bytes,status,created_at) select '{D}/feed/d'||i||'.jpg','{D}',100,'stored',now()-interval '3 hours' from generate_series(1,119) i")
t('quota: 151st upload in a day refused', f"select media_reserve_upload('{D}','{D}/feed/d200.jpg',100)", SR, val='per_day')
run(f"delete from media_upload_reservations where user_id='{D}'")
t('quota: commit marks the upload stored', f"select media_reserve_upload('{D}','{D}/feed/c.jpg',100); select media_commit_upload('{D}/feed/c.jpg'); select status from media_upload_reservations where path='{D}/feed/c.jpg'", SR, val='stored')
run(f"update media_upload_reservations set created_at = now() - interval '20 minutes', status='pending' where path='{D}/feed/c.jpg'")
t('quota: abandoned reservation forgotten after 15 minutes', f"select media_reserve_upload('{D}','{D}/feed/c2.jpg',100); select count(*) from media_upload_reservations where path='{D}/feed/c.jpg'", SR, val=0)
run(f"insert into storage.objects (bucket_id,name,metadata) values ('media','{D}/feed/big.jpg','{{\"size\": {49*1024*1024}}}')")
t('quota: account storage limit (50 MB) refused', f"select media_reserve_upload('{D}','{D}/feed/x.jpg',2097152)", SR, val='account_bytes')
t('quota: under the account limit still fine', f"select media_reserve_upload('{D}','{D}/feed/small.jpg',1000)", SR, val='ok')
t('quota: pending reservations count towards the account limit', f"select media_reserve_upload('{D}','{D}/feed/p1.jpg',900000); select media_reserve_upload('{D}','{D}/feed/p2.jpg',200000)", SR, val='account_bytes')
run(f"insert into storage.objects (bucket_id,name,metadata) select 'media','99999999-9999-9999-9999-99999999999'||(i%10)||'/feed/fill'||i||'.jpg','{{\"size\": {45*1024*1024}}}' from generate_series(1,19) i")
t('quota: project storage limit (900 MB) refused', f"select media_reserve_upload('{E}','{E}/feed/x.jpg',4000000)", SR, val='project_bytes')
run(f"delete from storage.objects where name like '%/feed/fill%' or name='{D}/feed/big.jpg'; delete from media_upload_reservations")
# quotas are atomic: 40 concurrent requests, hourly limit 30
import threading
results = []
def reserve(i):
    results.append(run(f"set role service_role; select media_reserve_upload('{E}','{E}/feed/race{i}.jpg',1000)")[1])
threads = [threading.Thread(target=reserve, args=(i,)) for i in range(40)]
[th.start() for th in threads]; [th.join() for th in threads]
t('quota: 40 concurrent uploads → exactly 30 accepted', f"select {results.count('ok')}", val=30)
t('quota: ...and exactly 10 refused for the hourly limit', f"select {results.count('per_hour')}", val=10)
t('quota: reservations match the accepted count', f"select count(*) from media_upload_reservations where user_id='{E}'", val=30)
run("delete from media_upload_reservations")
# orphans (A's files above: me.jpg current avatar, old.jpg replaced, unposted.jpg, r1.jpg recipe, PIMG post image)
run(f"update storage.objects set created_at = now() - interval '2 days' where name like '{A}/%'")
run(f"insert into storage.objects (bucket_id,name,owner,created_at) values ('media','{A}/feed/fresh.jpg','{A}',now() - interval '2 hours')")
run(f"set role authenticated; set request.jwt.claim.sub = '{ADM}'; select moderate('post','{P}','hide')")
t('orphans: unreferenced old files listed', "select string_agg(name, ',' order by name) from media_orphans()", SR, val=f"{A}/avatar/old.jpg,{A}/feed/1.jpg,{A}/feed/unposted.jpg")
t('orphans: hidden post\'s image is not an orphan', f"select count(*) from media_orphans() where name='{PIMG}'", SR, val=0)
t('orphans: files inside the grace period are not listed', f"select count(*) from media_orphans() where name='{A}/feed/fresh.jpg'", SR, val=0)
t('orphans: shorter grace includes them', f"select count(*) from media_orphans(interval '1 hour') where name='{A}/feed/fresh.jpg'", SR, val=1)
t('orphans: grace under an hour refused', "select * from media_orphans(interval '5 minutes')", SR, ok=False, err='at least 1 hour')
t('orphans: an upload in flight is not an orphan', f"insert into media_upload_reservations (path,user_id,bytes) values ('{A}/feed/unposted.jpg','{A}',10); select count(*) from media_orphans() where name='{A}/feed/unposted.jpg'", SR, val=0)
run("delete from media_upload_reservations")
t('not_public: lists what a visitor could not see', "select string_agg(name, ',' order by name) from media_not_public()", SR, val=",".join(sorted([f"{A}/avatar/old.jpg", f"{A}/feed/1.jpg", PIMG, f"{A}/feed/fresh.jpg", f"{A}/feed/unposted.jpg", f"{B}/feed/z.jpg"])))
run(f"set role authenticated; set request.jwt.claim.sub = '{ADM}'; select moderate('post','{P}','unhide')")
run(f"delete from storage.objects where name='{A}/feed/fresh.jpg'")
# account isolation
t('cannot read another member\'s synced data', f"select count(*) from user_data where user_id='{ADM}'", 'authenticated', A, val=0)
t('cannot change another member\'s synced data', f"update user_data set favourites='[]' where user_id='{ADM}' returning user_id", 'authenticated', A, val='')
t('cannot delete another member\'s post', f"delete from feed_posts where author_id='{ADM}' returning id", 'authenticated', A, val='')
t('cannot delete another member\'s reply', f"delete from forum_posts where author_id <> '{A}' returning id", 'authenticated', A, val='')
t('cannot edit another member\'s thread', f"update forum_threads set body='x' where author_id <> '{A}' returning id", 'authenticated', A, val='')
t('cannot remove another member\'s thumbs up', f"delete from thumbs where user_id <> '{A}' returning user_id", 'authenticated', A, val='')
t('cannot delete another member\'s files', f"delete from storage.objects where name not like '{A}/%' returning name", 'authenticated', A, val='')
# advisor clean-up: trigger functions aren't callable through the API
for fn in ['handle_new_user', 'feed_counts', 'thumb_counts', 'rate_limit', 'report_limits']:
    t(f'api: {fn}() not callable by visitors', f"select public.{fn}()", 'anon', ok=False, err='permission denied')
    t(f'api: {fn}() not callable by members', f"select public.{fn}()", 'authenticated', A, ok=False, err='permission denied')
t('api: validate_media_refs() not callable by members', "select public.validate_media_refs()", 'authenticated', A, ok=False, err='permission denied')
t('api: limit_reports() from the Codex patch is not left behind', "select count(*) from pg_proc where proname = 'limit_reports'", val=0)
t('reports: only one throttle trigger', "select count(*) from pg_trigger where tgrelid = 'public.reports'::regclass and not tgisinternal and tgname <> 'reports_self'", val=1)
# Visitors may call the 📸 visibility check (the thumbs read policy uses it); it only answers true/false.
t('api: thumb check answers visitors with a boolean', f"select public.thumb_target_ok('thread', gen_random_uuid())", 'anon', val='f')
t('triggers still fire after revoke (new thread counts reply)', f"select reply_count > 0 from forum_threads where title like 'Sunrise%'", val='t')
# erasure
t('delete refused while uploaded files remain', "select delete_my_account()", 'authenticated', A, ok=False, err='Uploaded files remain')
t('account kept after refused delete', f"select count(*) from profiles where id='{A}'", val=1)
# The app removes files through the Storage API first (CommunitySafety.clearMedia).
t('member removes own files', f"delete from storage.objects where name like '{A}/%' returning 1", 'authenticated', A)
t('delete my account', "select delete_my_account()", 'authenticated', A)
t('profile gone', f"select count(*) from profiles where id='{A}'", val=0)
t('their thread kept, author null', f"select count(*) from forum_threads where title like 'Sunrise%' and author_id is null", val=1)
t('their thumbs gone', f"select count(*) from thumbs where user_id='{A}'", val=0)
t('their feed posts + links + sync gone', f"select (select count(*) from feed_posts)+(select count(*) from profile_links)+(select count(*) from user_data where user_id='{A}')", val=0)
t('anon cannot call delete', "select delete_my_account()", 'anon', ok=False, err='permission denied')
# privacy-preserving rollback (supabase/rollback): never public while visitor-invisible files remain
RB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'supabase', 'rollback')
rb = lambda f: open(os.path.join(RB, f)).read()
run(f"insert into storage.objects (bucket_id,name) values ('media','{B}/feed/hidden-evidence.jpg')")
t('rollback: tier 3 refuses while invisible files remain', rb('tier3-make-media-public.sql'), ok=False, err='Refusing to make media public')
t('rollback: ...and changes nothing', "select public from storage.buckets where id='media'", val='f')
t('rollback: janitor-style quarantine of invisible files', "update storage.objects set bucket_id='media-quarantine' where bucket_id='media' and not public.media_public(name) returning 1", val=1)
t('rollback: tier 3 succeeds once only visible files remain', rb('tier3-make-media-public.sql') + "; select public from storage.buckets where id='media'", val='t')
t('rollback: optional direct uploads policy can be restored', rb('tier3-optional-direct-uploads.sql') + "; select count(*) from pg_policies where policyname='media: upload to own folder'", val=1)
t('rollback: roll forward makes media private again', rb('tier3-reprivatise.sql') + "; select public from storage.buckets where id='media'", val='f')
t('rollback: ...and removes direct uploads', "select count(*) from pg_policies where policyname in ('media: upload to own folder','media: replace own files')", val=0)
print('FAILURES:', fails); sys.exit(1 if fails else 0)
