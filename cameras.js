/*
 * Fujifilm camera bodies with in-camera (SOOC) film simulation control,
 * grouped by sensor, with the image processor each body uses.
 *
 * To add a new body, add it to the right sensor's `bodies` list as
 * [model, processor]. To add a new sensor, add a new entry.
 * A processor of "" means it isn't listed here.
 */
window.CAMERA_DB = (() => {
  const PROCESSORS = [
    "X-Processor 5", "X-Processor 4", "X-Processor Pro",
    "EXR Processor II", "EXR Processor Pro", "EXR Processor"
  ];

  // Newest first.
  const SENSORS = [
    { sensor: "X-Trans VI", detail: "X-Trans CMOS 6, APS-C (21 film simulation modes, adds FORTE CHROME)", bodies: [
      ["X-T6", ""]] },
    { sensor: "X-Trans V HR", detail: "X-Trans CMOS 5 HR, 40MP APS-C", bodies: [
      ["X-E5", "X-Processor 5"], ["X-T50", "X-Processor 5"], ["X100VI", "X-Processor 5"],
      ["X-T5", "X-Processor 5"], ["X-H2", "X-Processor 5"]] },
    { sensor: "X-Trans V HS", detail: "X-Trans CMOS 5 HS, 26MP stacked APS-C", bodies: [
      ["X-H2S", "X-Processor 5"]] },
    { sensor: "X-Trans IV", detail: "X-Trans CMOS 4, 26MP APS-C", bodies: [
      ["X-T30 III", "X-Processor 5"], ["X-M5", "X-Processor 5"], ["X-S20", "X-Processor 5"],
      ["X-T30 II", "X-Processor 4"], ["X-E4", "X-Processor 4"], ["X-S10", "X-Processor 4"],
      ["X-T4", "X-Processor 4"], ["X100V", "X-Processor 4"], ["X-Pro3", "X-Processor 4"],
      ["X-T30", "X-Processor 4"], ["X-T3", "X-Processor 4"]] },
    { sensor: "X-Trans III", detail: "X-Trans CMOS III, 24MP APS-C", bodies: [
      ["X-H1", "X-Processor Pro"], ["X-E3", "X-Processor Pro"], ["X-T20", "X-Processor Pro"],
      ["X100F", "X-Processor Pro"], ["X-T2", "X-Processor Pro"], ["X-Pro2", "X-Processor Pro"]] },
    { sensor: "X-Trans II", detail: "X-Trans CMOS II, 16MP APS-C", bodies: [
      ["X70", "EXR Processor II"], ["X-E2S", "EXR Processor II"], ["X100T", "EXR Processor II"],
      ["X-T10", "EXR Processor II"], ["X-T1", "EXR Processor II"], ["X-E2", "EXR Processor II"],
      ["X100S", "EXR Processor II"]] },
    { sensor: "X-Trans I", detail: "X-Trans CMOS, 16MP APS-C", bodies: [
      ["X-M1", "EXR Processor II"], ["X-E1", "EXR Processor Pro"], ["X-Pro1", "EXR Processor Pro"]] },
    { sensor: "X-Trans II (2/3\")", detail: "X-Trans CMOS II, 12MP 2/3-inch", bodies: [
      ["X30", "EXR Processor II"], ["XQ2", "EXR Processor II"], ["XQ1", "EXR Processor II"],
      ["X20", "EXR Processor II"]] },
    { sensor: "EXR-CMOS (2/3\")", detail: "EXR CMOS, 12MP 2/3-inch", bodies: [
      ["XF1", "EXR Processor"], ["X-S1", "EXR Processor"], ["X10", "EXR Processor"]] },
    { sensor: "Bayer APS-C", detail: "Standard Bayer CMOS, APS-C", bodies: [
      ["X-T200", ""], ["X-A7", ""], ["XF10", ""], ["X-T100", ""], ["X-A20", ""], ["X-A5", ""],
      ["X-A10", ""], ["X-A3", ""], ["X-A2", "EXR Processor II"], ["X-A1", "EXR Processor II"],
      ["X100", "EXR Processor"]] },
    { sensor: "1-inch CMOS", detail: "1-inch sensor", bodies: [
      ["X half", ""]] },
    { sensor: "GFX 100MP", detail: "102MP medium format Bayer", bodies: [
      ["GFX100RF", "X-Processor 5"], ["GFX100S II", "X-Processor 5"], ["GFX100 II", "X-Processor 5"],
      ["GFX100S", "X-Processor 4"], ["GFX100", "X-Processor 4"]] },
    { sensor: "GFX 50MP", detail: "51MP medium format Bayer", bodies: [
      ["GFX50S II", "X-Processor 4"], ["GFX50R", "X-Processor Pro"], ["GFX50S", "X-Processor Pro"]] }
  ];

  const BODIES = SENSORS.flatMap(s => s.bodies.map(([model, processor]) => ({ model, processor, sensor: s.sensor })));
  const find = model => BODIES.find(b => b.model.toLowerCase() === String(model || "").toLowerCase());

  return { PROCESSORS, SENSORS, BODIES, find };
})();
