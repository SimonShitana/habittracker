const yearPlanner = (() => {
  const currentYear = () => new Date().getFullYear();
  const goalsFor = year => state.yearGoals?.[year] || [];
  const progress = goals => goals.filter(g => g.done).length + " of " + goals.length + " achieved";

  function card() {
    const year = currentYear(), goals = goalsFor(year);
    return btn("year-plan", icon("pen") +
      `<span>Year planner · ${year}<em>${goals.length ? progress(goals) : "Write your first goal"}</em></span>
       <span aria-hidden="true">›</span>`, "card planner-card", 'aria-haspopup="dialog"');
  }

  function open() {
    state.yearGoals ??= {};
    let year = currentYear(), editing = -1, removing = -1;
    const years = [...new Set([year + 1, year, ...Object.keys(state.yearGoals).map(Number)])].sort((a,b) => b-a);
    modal.setAttribute("aria-labelledby", "planner-title");
    show(`<div class="row"><h2 id="planner-title">Year planner</h2>${btn("close","×","close",'aria-label="Close planner"')}</div>
      <div id="year-plan">
        <div class="row"><select id="goal-year" aria-label="Goal year">
          ${years.map(y => `<option ${year === y ? "selected" : ""}>${y}</option>`).join("")}
        </select><span role="status" id="goal-count"></span></div>
        <progress id="goal-progress" aria-label="Yearly goal progress"></progress>
        <form id="goal-form">
          <label>My goal<textarea name="goal" maxlength="240" rows="2" required></textarea></label>
          <div class="row"><button type="button" id="goal-cancel" hidden>Cancel</button>
          <button class="black wide" type="submit">Add goal</button></div>
        </form>
        <div id="goal-list"></div>
      </div>`);
    const panel = $("#year-plan"), form = $("#goal-form"), input = form.elements.goal;
    const list = $("#goal-list"), cancel = $("#goal-cancel"), selector = $("#goal-year");
    function resetForm() {
      editing = removing = -1;
      input.value = "";
      cancel.hidden = true;
      form.querySelector("[type=submit]").textContent = "Add goal";
    }
    function draw() {
      const goals = goalsFor(year);
      $("#goal-count").textContent = progress(goals);
      $("#goal-progress").max = goals.length || 1;
      $("#goal-progress").value = goals.filter(g => g.done).length;
      list.innerHTML = goals.map((g,i) => `
        <div class="goal-row" data-index="${i}">
          <label><input type="checkbox" ${g.done ? "checked" : ""}><span>${safe(g.text)}</span></label>
          <button type="button" data-edit aria-label="Edit goal ${i+1}">${icon("pen")}</button>
        </div>`).join("") || "<p>No goals yet for " + year + ".</p>";
      if (editing >= 0) {
        list.innerHTML = `<div class="goal-remove">${removing === editing ?
          '<span>Remove this goal?</span><button data-keep>Keep</button><button data-delete>Remove</button>' :
          '<button data-remove>Remove goal</button>'}</div>` + list.innerHTML;
      }
    }
    async function commit(goals, changedIndex) {
      const previous = goalsFor(year);
      state.yearGoals[year] = goals;
      panel.inert = true;
      const selectedYear = year;
      try {
        await save();
        if (changedIndex === undefined) resetForm();
        if (panel.isConnected) {
          draw();
          list.querySelectorAll("input")[changedIndex]?.focus({ preventScroll: true });
        }
        const shortcut = $(".planner-card");
        if (shortcut) shortcut.outerHTML = card();
      } catch {
        state.yearGoals[selectedYear] = previous;
        if (panel.isConnected) draw();
        notice("Couldn’t save this goal. Please try again.");
      } finally { panel.inert = false; }
    }
    selector.onchange = () => {
      year = Number(selector.value);
      resetForm();
      draw();
    };
    cancel.onclick = () => { resetForm(); draw(); };
    form.onsubmit = event => {
      event.preventDefault();
      const text = input.value.trim();
      if (!text) { input.focus(); return; }
      const goals = [...goalsFor(year)];
      if (editing < 0) goals.push({text, done:false});
      else goals[editing] = {...goals[editing], text};
      commit(goals);
    };
    list.onchange = event => {
      const i = Number(event.target.closest(".goal-row").dataset.index);
      const goals = [...goalsFor(year)];
      goals[i] = {...goals[i], done:event.target.checked};
      commit(goals, i);
    };
    list.onclick = event => {
      const button = event.target.closest("button");
      if (!button) return;
      if (button.hasAttribute("data-edit")) {
        editing = Number(button.closest(".goal-row").dataset.index);
        removing = -1;
        input.value = goalsFor(year)[editing].text;
        cancel.hidden = false;
        form.querySelector("[type=submit]").textContent = "Save changes";
        input.focus();
      } else if (button.hasAttribute("data-remove")) removing = editing;
      else if (button.hasAttribute("data-keep")) removing = -1;
      else if (button.hasAttribute("data-delete") && editing >= 0 && removing === editing) {
        return commit(goalsFor(year).filter((_,i) => i !== editing));
      }
      draw();
    };
    draw();
  }
  return { card, open };
})();
