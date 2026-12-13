export async function runGradePool(tasks, concurrency, staggerMs) {
  var n = Math.max(1, Math.min(4, concurrency || 2));
  var stagger = typeof staggerMs === "number" ? staggerMs : 400;
  var next = 0;
  var worker = async function(w2) {
    if (w2 > 0) {
      try {
        await new Promise(function(r) {
          setTimeout(r, stagger * w2);
        });
      } catch (e) {
      }
    }
    while (true) {
      var my = next;
      next = my + 1;
      if (my >= tasks.length) return;
      try {
        await tasks[my]();
      } catch (e) {
      }
    }
  };
  var workers = [];
  for (var w = 0; w < n; w++) workers.push(worker(w));
  await Promise.all(workers);
}
