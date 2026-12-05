"use strict";
const el = (id) => document.getElementById(id);
const inputs = ["base", "a", "b"].map(el);
const samples = [
  "id,item,place,owner\n101,Projector,Hall,Sam\n102,Microphone,Hatch,Jo\n103,Camera,Office,Lee\n104,Screen,Hall,Sam",
  "id,item,place,owner\n101,Projector,Studio,Sam\n102,Microphone,Store,Jo\n104,Screen,Hall,Sam\n105,Tripod,Hall,Lee",
  "id,item,place,owner\n101,Projector,Hall,Rae\n102,Microphone,Stage,Jo\n103,Camera,Office,Kim\n104,Screen,Hall,Sam",
];
let tables,
  plan,
  generation = 0,
  example = false;
let choices = new Map();
function clearReview() {
  plan = null;
  choices = new Map();
  el("issues").replaceChildren();
  el("save").disabled = el("receipt").disabled = true;
}
function prepare(data) {
  const parsed = data.map((s, i) => {
    try {
      return RecordMerge.parse(s);
    } catch (err) {
      throw Error(["Original", "Copy A", "Copy B"][i] + ": " + err.message);
    }
  });
  tables = parsed;
  const key = el("key");
  key.replaceChildren(...tables[0].header.map((h) => new Option(h, h)));
  key.disabled = el("start").disabled = false;
  el("status").textContent =
    "Select the column that uniquely identifies each record, then compare.";
}
async function readFiles() {
  const version = ++generation;
  example = false;
  tables = null;
  clearReview();
  el("key").replaceChildren();
  el("key").disabled = el("start").disabled = true;
  if (!inputs.every((input) => input.files.length)) {
    el("status").textContent =
      "Choose all three files to compare your records.";
    return;
  }
  try {
    const data = await Promise.all(
      inputs.map(async (i) =>
        new TextDecoder("utf-8", { fatal: true }).decode(
          await i.files[0].arrayBuffer(),
        ),
      ),
    );
    if (version === generation) prepare(data);
  } catch (err) {
    if (version === generation) el("status").textContent = err.message;
  }
}
function status() {
  const remaining = plan.conflicts.length - choices.size;
  el("status").textContent =
    (example ? "Example equipment register. " : "") +
    plan.records.length +
    " distinct records · " +
    remaining +
    " of " +
    plan.conflicts.length +
    " decisions remaining." +
    (remaining ? "" : " Ready to export.");
  el("save").disabled = el("receipt").disabled = remaining !== 0;
}
function node(tag, text, css) {
  const element = document.createElement(tag);
  if (text !== null) element.textContent = text;
  if (css) element.className = css;
  return element;
}
function compare() {
  clearReview();
  try {
    plan = RecordMerge.reconcile(tables, el("key").value);
    const fragment = document.createDocumentFragment();
    plan.conflicts.forEach((c, i) => {
      const group = node("div", null, "conflict");
      const heading = node("h3", c.id + " / " + (c.column ?? "Whole record"));
      heading.id = "decision-" + i;
      group.setAttribute("role", "group");
      group.setAttribute("aria-labelledby", heading.id);
      group.append(heading);
      const list = node("div", null, "options");
      c.values.forEach((v, j) => {
        const label = node("label", null, "pick");
        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = "choice-" + i;
        radio.addEventListener("change", () => {
          choices.set(i, j);
          status();
        });
        const value = Array.isArray(v)
          ? v.map((x, k) => plan.header[k] + ": " + x).join("\n")
          : v;
        label.append(
          radio,
          node("strong", ["Original", "Copy A", "Copy B"][j]),
          node(
            "span",
            value === null
              ? "(row absent)"
              : value === ""
                ? "(empty field)"
                : value,
            "value",
          ),
        );
        list.append(label);
      });
      group.append(list);
      fragment.append(group);
    });
    el("issues").append(fragment);
    el("start").disabled = true;
    status();
  } catch (err) {
    el("status").textContent = err.message;
  }
}
function exportResult(receipt) {
  const result = RecordMerge.finish(plan, choices);
  const decisions = plan.conflicts.map((c, i) => ({
    key: c.id,
    column: c.column,
    selected: ["original", "copy_a", "copy_b"][choices.get(i)],
  }));
  const log = {
    key_column: plan.key,
    columns: result.header,
    decisions,
    changes: result.changes,
  };
  const blob = new Blob(
    [receipt ? JSON.stringify(log, null, 2) : RecordMerge.csv(result)],
    { type: receipt ? "application/json" : "text/csv;charset=utf-8" },
  );
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(blob);
  anchor.download = receipt ? "merge-review.json" : "merged.csv";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
}
inputs.forEach((i) => i.addEventListener("change", readFiles));
el("demo").onclick = () => {
  if (
    !example &&
    choices.size &&
    !window.confirm("Replace this review with the example?")
  )
    return;
  generation++;
  example = true;
  inputs.forEach((i) => (i.value = ""));
  clearReview();
  prepare(samples);
  compare();
};
el("key").onchange = () => {
  clearReview();
  el("start").disabled = false;
  el("status").textContent = "Key changed. Compare again to review.";
};
el("start").onclick = compare;
el("save").onclick = () => exportResult(false);
el("receipt").onclick = () => exportResult(true);
