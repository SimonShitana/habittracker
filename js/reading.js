const dailyReading = (() => {
  const line = q => "Day " + q.day + " of 365 · " + q.monthDay;

  function card() {
    const q = KwathaQuotes.getDailyQuote();
    return btn("reading",
      `<span class="row"><small>${line(q)}</small><span class="reading-ref">${safe(q.verseRef)}<span aria-hidden="true"> ›</span></span></span>
       <span class="reading-excerpt">${safe(q.quote)}</span>
       <span class="reading-cue">${safe(q.driveNote)}</span>`,
      "card reading-card", 'aria-haspopup="dialog"');
  }

  function open() {
    const q = KwathaQuotes.getDailyQuote();
    modal.classList.add("reading-sheet");
    modal.setAttribute("aria-labelledby", "reading-title");
    show(`<div class="row"><h2 id="reading-title">Today’s reading</h2>${btn("close","×","close",'aria-label="Close reading"')}</div>
      <article id="reading-text">
        <small>${line(q)}</small>
        <h3>${safe(q.verseRef)} <span>World English Bible</span></h3>
        <blockquote>${safe(q.quote)}</blockquote>
        <div class="reading-note"><small>${safe(q.theme)} · Drive cue</small>${safe(q.driveNote)}</div>
      </article>`);
  }
  return { card, open };
})();
