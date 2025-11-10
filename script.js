let bibleData = [];
let books = [];
let highlights = JSON.parse(localStorage.getItem("highlights") || "[]");
let notes = JSON.parse(localStorage.getItem("notes") || "{}");
let showingStories = false;
let showingSingleStory = false;

/* ---------- LOAD DATA ---------- */
fetch("data/bible.json")
  .then(res => res.json())
  .then(data => {
    bibleData = (data.verses || data).map(v => ({ ...v, text: cleanVerse(v.text) }));
    books = [...new Set(bibleData.map(v => v.book_name))];
    loadBooks();
    setupTheme();
    setTimeout(showVerseOfDay, 200);
  })
  .catch(err => console.error("Bible load error:", err));

/* ---------- CLEAN VERSES ---------- */
function cleanVerse(text) {
  if (!text) return "";
  return text
    .replace(/\{H\d+\}/g, "")
    .replace(/\{G\d+\}/g, "")
    .replace(/\([A-Z]?\d+\)/g, "")
    .replace(/\{[^}]*\}/g, "")
    .replace(/\([^)]*\)/g, "")
    .replace(/<\/?[^>]+(>|$)/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/* ---------- BOOKS & CHAPTERS ---------- */
function loadBooks() {
  const bookSel = document.getElementById("bookSelect");
  bookSel.innerHTML = "";
  books.forEach(b => {
    const opt = document.createElement("option");
    opt.value = b;
    opt.textContent = b;
    bookSel.appendChild(opt);
  });
  bookSel.addEventListener("change", loadChapters);
  loadChapters();
}

function loadChapters() {
  const book = document.getElementById("bookSelect").value;
  const chSel = document.getElementById("chapterSelect");
  chSel.innerHTML = "";
  const chapters = [
    ...new Set(bibleData.filter(v => v.book_name === book).map(v => v.chapter))
  ];
  chapters.forEach(ch => {
    const opt = document.createElement("option");
    opt.value = ch;
    opt.textContent = "Chapter " + ch;
    chSel.appendChild(opt);
  });
  chSel.addEventListener("change", loadVerses);
  loadVerses();
}

function loadVerses() {
  if (showingStories) return;

  const book = document.getElementById("bookSelect").value;
  const ch = parseInt(document.getElementById("chapterSelect").value);
  const cont = document.getElementById("verses");

  // Trigger the golden page-flip
  cont.classList.add("animate");
  setTimeout(() => cont.classList.remove("animate"), 700);

  // Soft fade-out
  cont.classList.remove("fade-slide-active");
  cont.classList.add("fade-slide-enter");

  setTimeout(() => {
    cont.innerHTML = "";

    const verses = bibleData.filter(v => v.book_name === book && v.chapter === ch);

    verses.forEach(v => {
      const id = `${book}-${ch}-${v.verse}`;
      const p = document.createElement("p");
      p.classList.add("verse");
      p.dataset.id = id;
      p.innerHTML = `<b>${v.verse}</b>. ${cleanVerse(v.text)}`;

      const isHighlighted = highlights.find(h => h.book_name === book && h.chapter === ch && h.verse === v.verse);
      const hasNote = notes[id];

      if (isHighlighted && hasNote) p.classList.add("both-marked");
      else if (isHighlighted) p.classList.add("highlighted");
      else if (hasNote) p.classList.add("noted");

      p.addEventListener("click", () => openNoteDialog(v));
      p.addEventListener("contextmenu", e => {
        e.preventDefault();
        toggleHighlight(p, v);
      });

      cont.appendChild(p);
    });

    requestAnimationFrame(() => {
      cont.classList.remove("fade-slide-enter");
      cont.classList.add("fade-slide-active");
    });
  }, 200);
}


/* ---------- HIGHLIGHT SYSTEM ---------- */
function toggleHighlight(el, verse) {
  const id = el.dataset.id;
  const isHighlighted = el.classList.contains("highlighted") || el.classList.contains("both-marked");

  if (isHighlighted) {
    highlights = highlights.filter(v => `${v.book_name}-${v.chapter}-${v.verse}` !== id);
  } else {
    highlights.push(verse);
  }

  localStorage.setItem("highlights", JSON.stringify(highlights));
  refreshVerseColor(el, verse);
  renderHighlights();
}

function refreshVerseColor(el, verse) {
  const id = el.dataset.id;
  const hasHighlight = highlights.find(v => `${v.book_name}-${v.chapter}-${v.verse}` === id);
  const hasNote = notes[id];

  el.classList.remove("highlighted", "noted", "both-marked");
  if (hasHighlight && hasNote) el.classList.add("both-marked");
  else if (hasHighlight) el.classList.add("highlighted");
  else if (hasNote) el.classList.add("noted");
}

/* ---------- NOTES SYSTEM ---------- */
function openNoteDialog(verse) {
  const modal = document.getElementById("noteModal");
  const noteInput = document.getElementById("noteInput");
  const title = document.getElementById("noteTitle");
  const saveBtn = document.getElementById("saveNoteBtn");
  const cancelBtn = document.getElementById("cancelNoteBtn");

  const noteKey = `${verse.book_name}-${verse.chapter}-${verse.verse}`;
  noteInput.value = notes[noteKey] || "";
  title.textContent = `📝 Note for ${verse.book_name} ${verse.chapter}:${verse.verse}`;
  modal.style.display = "flex";

  saveBtn.onclick = () => {
    const text = noteInput.value.trim();
    if (text === "") delete notes[noteKey];
    else notes[noteKey] = text;

    localStorage.setItem("notes", JSON.stringify(notes));
    modal.style.display = "none";
    renderNotes();
    const el = document.querySelector(`[data-id='${noteKey}']`);
    if (el) refreshVerseColor(el, verse);
  };

  cancelBtn.onclick = () => {
    modal.style.display = "none";
  };

  // close modal if clicking outside content
  modal.onclick = e => {
    if (e.target === modal) modal.style.display = "none";
  };
}

/* ---------- DELETE ---------- */
function deleteHighlight(index) {
  highlights.splice(index, 1);
  localStorage.setItem("highlights", JSON.stringify(highlights));
  renderHighlights();
  loadVerses();
}

function deleteNote(key) {
  delete notes[key];
  localStorage.setItem("notes", JSON.stringify(notes));
  renderNotes();
  loadVerses();
}

function renderHighlights(filter = "") {
  const list = document.getElementById("highlightList");
  list.innerHTML = "";

  const filtered = highlights.filter(v => {
    const key = `${v.book_name} ${v.chapter}:${v.verse}`.toLowerCase().replace(/[-:]/g, " ");
    const normalizedFilter = filter.toLowerCase().replace(/[-:]/g, " ");
    return key.includes(normalizedFilter) || cleanVerse(v.text).toLowerCase().includes(filter);
  });

  if (filtered.length === 0) {
    list.innerHTML = `<li style="opacity:0.6">Right-click a verse to highlight it.</li>`;
    return;
  }

  filtered.forEach((v, i) => {
    const verseText = highlightSearchMatch(
      `${v.book_name} ${v.chapter}:${v.verse} — ${cleanVerse(v.text)}`,
      filter
    );
    const li = document.createElement("li");
    li.innerHTML = `<span>${verseText}</span>`;
    li.classList.add("highlight-item");

    // 🖱️ Click highlight to remove
    li.addEventListener("click", () => {
      highlights.splice(i, 1);
      localStorage.setItem("highlights", JSON.stringify(highlights));
      renderHighlights(filter);
      loadVerses();
    });

    list.appendChild(li);
  });
}

function renderNotes(filter = "") {
  const list = document.getElementById("noteList");
  list.innerHTML = "";

  const entries = Object.entries(notes).filter(([key, text]) => {
    const normalizedKey = key.toLowerCase().replace(/[-:]/g, " ").replace(/\s+/g, " ");
    const normalizedFilter = filter.toLowerCase().replace(/[-:]/g, " ").replace(/\s+/g, " ");
    return normalizedKey.includes(normalizedFilter) || text.toLowerCase().includes(normalizedFilter);
  });

  if (entries.length === 0) {
    list.innerHTML = `<li style="opacity:0.6">Left-click a verse to add a note.</li>`;
    return;
  }

  entries.forEach(([key, text]) => {
    const [book, ch, v] = key.split("-");
    const verseText = highlightSearchMatch(`${book} ${ch}:${v} — ${text}`, filter);
    const li = document.createElement("li");
    li.innerHTML = `<span>${verseText}</span>`;
    li.classList.add("note-item");

    // 🖱️ Click note to remove
    li.addEventListener("click", () => {
      delete notes[key];
      localStorage.setItem("notes", JSON.stringify(notes));
      renderNotes(filter);
      loadVerses();
    });

    list.appendChild(li);
  });
}

function highlightSearchMatch(text, query) {
  if (!query) return text;
  const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi");
  return text.replace(regex, `<mark style="background: var(--accent); color: #000;">$1</mark>`);
}
/* ---------- SOFT ALERT MESSAGE ---------- */
function showSoftAlert(message) {
  let existing = document.getElementById("softAlert");
  if (existing) existing.remove();

  const alertBox = document.createElement("div");
  alertBox.id = "softAlert";
  alertBox.textContent = message;
  alertBox.style.position = "fixed";
  alertBox.style.top = "15px";
  alertBox.style.left = "50%";
  alertBox.style.transform = "translateX(-50%)";
  alertBox.style.background = "linear-gradient(135deg, #f9d976, #f39f86)";
  alertBox.style.color = "#222";
  alertBox.style.padding = "10px 22px";
  alertBox.style.borderRadius = "10px";
  alertBox.style.boxShadow = "0 2px 10px rgba(0,0,0,0.25)";
  alertBox.style.fontSize = "1rem";
  alertBox.style.fontWeight = "600";
  alertBox.style.zIndex = "9999";
  alertBox.style.opacity = "0";
  alertBox.style.transition = "opacity 0.4s ease, transform 0.4s ease";
  document.body.appendChild(alertBox);

  requestAnimationFrame(() => {
    alertBox.style.opacity = "1";
    alertBox.style.transform = "translateX(-50%) translateY(0)";
  });

  setTimeout(() => {
    alertBox.style.opacity = "0";
    alertBox.style.transform = "translateX(-50%) translateY(-10px)";
    setTimeout(() => alertBox.remove(), 500);
  }, 2500);
}

/* ---------- THEME ---------- */
function setupTheme() {
  const t = document.getElementById("themeToggle");
  const theme = localStorage.getItem("theme");
  if (theme === "dark") {
    document.body.classList.add("dark");
    t.textContent = "☀️ Light Mode";
  }
  t.addEventListener("click", () => {
    document.body.classList.toggle("dark");
    const d = document.body.classList.contains("dark");
    t.textContent = d ? "☀️ Light Mode" : "🌙 Dark Mode";
    localStorage.setItem("theme", d ? "dark" : "light");
  });
}

/* ---------- STORIES BUTTON ---------- */
document.getElementById("storiesToggle").addEventListener("click", toggleStories);

/* ---------- STORIES BUTTON ---------- */
document.getElementById("storiesToggle").addEventListener("click", toggleStories);

function toggleStories() {
  const cont = document.getElementById("verses");
  const btn = document.getElementById("storiesToggle");

  // 🔒 Block if Parables mode is active
  if (showingParables) {
    showSoftAlert("🕊️ Please turn off Parables mode before opening Stories.");
    return;
  }

  showingStories = !showingStories;

  if (showingStories) {
    btn.textContent = "📜 Bible";
    renderStories();
  } else {
    btn.textContent = "📖 Stories";
    loadVerses();
  }
}

/* ---------- RENDER STORIES (WITH SEARCH + GLOW) ---------- */
function renderStories(filter = "") {
  const cont = document.getElementById("verses");
  cont.innerHTML = "";

  const title = document.createElement("h2");
  title.textContent = "Stories of the Bible";
  title.style.textAlign = "center";
  cont.appendChild(title);

  const filtered = bibleStories.filter(s =>
    s.title.toLowerCase().includes(filter.toLowerCase()) ||
    s.desc.toLowerCase().includes(filter.toLowerCase())
  );

  if (filtered.length === 0) {
    const msg = document.createElement("p");
    msg.style.opacity = "0.6";
    msg.textContent = `No stories found for "${filter}".`;
    cont.appendChild(msg);
    return;
  }

  filtered.forEach(s => {
    const div = document.createElement("div");
    div.className = "story-item";
    div.innerHTML = `
      <b class="story-glow">${highlightSearchMatch(s.title, filter)}</b><br>
      <span style="opacity:0.9">${highlightSearchMatch(s.desc, filter)}</span>
    `;
    div.addEventListener("click", () => openStoryDetail(s));
    cont.appendChild(div);
  });
}

/* ---------- OPEN SINGLE STORY VIEW ---------- */
function openStoryDetail(story) {
  showingSingleStory = true;               // <- mark that we're inside a single story view
  const cont = document.getElementById("verses");
  cont.innerHTML = `
    <button id="backToStories" class="control-btn" style="margin-bottom:15px;">← Back to Stories</button>
    <h2 style="text-align:center;">${story.title}</h2>
    <div class="story-full" style="line-height:1.8;font-size:1.05rem; max-height:66vh; overflow:auto; padding-right:8px;">
      <p>${story.full}</p>
      <p style="font-style:italic; color:var(--muted); margin-top:10px;">✨ Reflection: ${story.reflection}</p>
    </div>
  `;

  document
    .getElementById("backToStories")
    .addEventListener("click", () => {
      showingSingleStory = false;            // <- leaving single story view
      renderStories();
    });
}
/* ---------- DETAILED DEVOTIONAL STORIES ---------- */
const bibleStories = [
  {
    title: "Creation of the World",
    desc: "God speaks light and life into existence.",
    full: "In the beginning, before there was time or form, God spoke. With each word, the universe took shape — light broke the darkness, oceans found their depth, and the stars took their places. The earth blossomed with trees and rivers, and life began to breathe. Last of all, God formed man and woman in His image, blessing them with His likeness and purpose. Creation wasn’t random; it was personal — the loving design of a God who desired relationship with humanity.",
    reflection: "The same voice that called galaxies into being can speak peace and renewal into your life today."
  },
  {
    title: "Adam and Eve in the Garden",
    desc: "A story of love, choice, and grace.",
    full: "God placed Adam and Eve in the Garden of Eden, a paradise filled with beauty and life. They walked with Him in perfect peace. Yet, temptation entered through the serpent’s whisper — questioning God’s goodness. They ate the forbidden fruit and lost their innocence. Shame covered them, but so did God’s mercy. He clothed them, promising that one day, a Savior would restore what was broken. Even in failure, grace was already at work.",
    reflection: "Sin separates, but grace restores. God’s mercy reaches even where we fall."
  },
  {
    title: "Cain and Abel",
    desc: "Jealousy meets God’s justice and mercy.",
    full: "Cain and Abel, the sons of Adam and Eve, brought offerings to God. Abel’s gift came from faith; Cain’s came from pride. When God favored Abel’s heart, jealousy consumed Cain. He rose against his brother and killed him. Yet even as justice fell, God marked Cain — not for punishment alone, but for protection, showing mercy even to the fallen.",
    reflection: "God sees the heart, not the offering. Guard your spirit from envy, and walk in love."
  },
  {
    title: "Noah and the Ark",
    desc: "Faith obeys even when the world mocks.",
    full: "When the world was filled with violence and corruption, God called Noah to build an ark. Though mocked and doubted, Noah obeyed. The rains fell, and the waters covered the earth, but Noah and his family were safe in God’s covenant. When the flood subsided, a rainbow appeared — the eternal symbol of God’s promise never to destroy the earth by flood again.",
    reflection: "Obedience to God today builds the ark that saves your future tomorrow."
  },
  {
    title: "The Tower of Babel",
    desc: "Pride divided what unity built.",
    full: "Humanity gathered to build a tower that would reach heaven — a monument to their pride. God saw their self-glory and confused their language, scattering them across the earth. Their ambition was stopped, but God’s plan for diversity and dependence on Him began.",
    reflection: "True unity is built not in pride, but in humility before God."
  },
  {
    title: "God’s Promise to Abraham",
    desc: "Faith begins with trust in unseen promises.",
    full: "God called Abraham to leave everything familiar and journey toward an unseen land. With no map, only a promise, Abraham obeyed. God told him his descendants would be as countless as the stars. Through faith and patience, Abraham became the father of nations — not because he was perfect, but because he believed God could do the impossible.",
    reflection: "Faith is not seeing the path; it’s walking because you trust the One who leads."
  },
  {
    title: "Isaac’s Birth",
    desc: "Joy comes in God’s timing.",
    full: "Abraham and Sarah waited decades for the child God promised. When it finally happened, laughter filled their tent — and they named him Isaac, meaning 'laughter.' God’s promises might delay, but they never die.",
    reflection: "God’s timing tests our patience but never betrays our faith."
  },
  {
    title: "Jacob’s Dream",
    desc: "Heaven touches earth through grace.",
    full: "Fleeing from his brother’s anger, Jacob slept in the wilderness and dreamed of a ladder reaching heaven, with angels ascending and descending. God renewed His covenant promise: 'I am with you.' Jacob awoke in awe and declared, 'Surely the Lord is in this place.'",
    reflection: "Even in the loneliest places, God is closer than we think."
  },
  {
    title: "Joseph’s Journey",
    desc: "From the pit to the palace — God’s plan prevails.",
    full: "Betrayed by his brothers, sold into slavery, and thrown into prison, Joseph’s dreams seemed dead. But through faithfulness and wisdom, God raised him to power in Egypt. When famine struck, his brothers came begging for food. Joseph forgave them, saying, 'You meant it for evil, but God meant it for good.'",
    reflection: "Your pain can become someone else’s salvation when you let God write your story."
  },
  {
    title: "Moses and the Burning Bush",
    desc: "A reluctant man meets a holy calling.",
    full: "While tending sheep, Moses saw a bush that burned but was not consumed. From its flames, God called him to deliver Israel from slavery. Moses hesitated — 'Who am I?' — but God replied, 'I will be with you.' With trembling faith, Moses obeyed, and the greatest deliverance in history began.",
    reflection: "When you feel unqualified, remember God qualifies the willing, not the perfect."
  },
  {
    title: "The Exodus from Egypt",
    desc: "Freedom through faith and obedience.",
    full: "Under God’s mighty hand, plagues struck Egypt until Pharaoh relented. Israel left slavery behind, led by a pillar of cloud and fire. When trapped at the Red Sea, God parted the waters, and His people walked through on dry land. The song of freedom rose for the first time.",
    reflection: "God’s power makes a way even when there seems to be no way."
  },
  {
    title: "The Ten Commandments",
    desc: "Law written by love, not control.",
    full: "On Mount Sinai, thunder and glory filled the sky as Moses received God’s commandments. These weren’t burdens, but boundaries — gifts to teach Israel how to live in peace with God and one another. The stone tablets carried the heartbeat of heaven — love, truth, and order.",
    reflection: "Obedience isn’t restriction; it’s protection from what breaks us."
  },
  {
    title: "David and Goliath",
    desc: "Faith turns giants into stepping stones.",
    full: "David, a young shepherd, faced the Philistine giant Goliath with only a sling and five stones. While others saw danger, David saw an opportunity to honor God. One stone flew, the giant fell, and God’s name was glorified.",
    reflection: "Faith isn’t the absence of fear; it’s choosing courage because you trust God more than your fear."
  },
  {
    title: "Ruth’s Loyalty",
    desc: "Faithfulness opens doors to destiny.",
    full: "Ruth left everything familiar to stay with her mother-in-law Naomi, saying, 'Your people will be my people, your God my God.' Through kindness and courage, she met Boaz, and from their union came the lineage of Jesus Christ.",
    reflection: "Small acts of loyalty today shape great legacies tomorrow."
  },
  {
    title: "Daniel in the Lion’s Den",
    desc: "Faith that stands when others bow.",
    full: "Daniel refused to stop praying, even when it meant death. Thrown into a den of lions, he spent the night surrounded by danger — but God shut their mouths. In the morning, he stood unharmed, and even kings proclaimed God’s greatness.",
    reflection: "Faith under pressure becomes testimony under victory."
  },
  {
    title: "Esther’s Courage",
    desc: "A queen’s bravery saves a nation.",
    full: "When a plot arose to destroy her people, Queen Esther risked her life by entering the king’s court uninvited. Her courage turned fear into freedom. Because she spoke, the Jews were saved from destruction.",
    reflection: "Courage often begins with one person who refuses to stay silent."
  },
  {
    title: "Jonah and the Great Fish",
    desc: "Running from God leads only back to Him.",
    full: "Jonah fled from God’s command to preach in Nineveh. A storm rose, and Jonah was thrown overboard, swallowed by a great fish. Inside, he prayed, and God gave him a second chance. He obeyed, and a city was saved.",
    reflection: "You can’t outrun mercy — it swims faster than rebellion."
  },
  {
    title: "Jesus Calms the Storm",
    desc: "Peace that commands the winds.",
    full: "As waves crashed around the disciples’ boat, fear filled their hearts. Jesus stood and rebuked the storm: 'Peace, be still.' The wind obeyed, and calm returned. They marveled, realizing that even the seas know His voice.",
    reflection: "No storm can silence the voice of the Savior within it."
  },
  {
    title: "Feeding the Five Thousand",
    desc: "Little becomes much in Jesus’ hands.",
    full: "A boy brought his small lunch — five loaves and two fish — to Jesus. The crowd was hungry, but Jesus blessed it, broke it, and fed everyone with baskets left over. Where there was lack, His touch brought abundance.",
    reflection: "Offer what you have, and watch God multiply it beyond measure."
  },
  {
    title: "The Good Samaritan",
    desc: "Love that crosses boundaries.",
    full: "A man was beaten and left on the road. Religious men passed him by, but a Samaritan — despised by the Jews — stopped, bandaged his wounds, and cared for him. Jesus said, 'Go and do likewise.' Love is the true measure of faith.",
    reflection: "Real love sees need, not difference."
  },
  {
    title: "The Prodigal Son",
    desc: "A Father’s love that restores the lost.",
    full: "A young man demanded his inheritance, left home, and wasted everything. When he returned in shame, his father ran to him, clothed him, and threw a feast. The son expected punishment — he found grace instead.",
    reflection: "No matter how far you run, the Father’s arms remain open."
  },
  {
    title: "The Crucifixion",
    desc: "Love nailed to a cross for the world.",
    full: "On a hill called Calvary, Jesus bore the weight of humanity’s sin. He was beaten, mocked, and crucified — yet His words were, 'Father, forgive them.' As darkness covered the land, love triumphed through sacrifice.",
    reflection: "The cross wasn’t defeat; it was love’s greatest victory."
  },
  {
    title: "The Resurrection",
    desc: "Life conquers death.",
    full: "On the third day, the tomb was empty. Angels declared, 'He is not here; He is risen!' Despair turned to joy, and the world was forever changed. Death lost its sting, and hope became eternal.",
    reflection: "Every ending in God’s hands becomes the beginning of new life."
  },
  {
    title: "The Holy Spirit at Pentecost",
    desc: "Power that transforms ordinary hearts.",
    full: "In the upper room, the disciples prayed and waited. Suddenly, a sound like rushing wind filled the house. Flames of fire appeared, resting on each of them. They began to speak in new tongues as the Spirit gave them power. The Church was born that day.",
    reflection: "God’s Spirit still ignites hearts with boldness today."
  },
  {
    title: "Paul’s Conversion",
    desc: "From persecutor to preacher.",
    full: "Saul hunted believers with zeal, until one day a light from heaven blinded him. Jesus spoke, 'Why do you persecute Me?' In that encounter, Saul became Paul — transformed by grace and called to spread the Gospel to nations.",
    reflection: "No one is too far gone for God’s love to reach."
  },
  {
    title: "The Ascension",
    desc: "Christ’s glory returns to heaven.",
    full: "After His resurrection, Jesus appeared to many and taught them about the kingdom of God. Then, before their eyes, He was lifted up into heaven. The disciples watched in awe as angels promised, 'He will return in the same way.'",
    reflection: "We live not in goodbye, but in the hope of His glorious return."
  }
];
document.getElementById("parablesToggle").addEventListener("click", toggleParables);

let showingParables = false;
let showingSingleParable = false;

function toggleParables() {
  const cont = document.getElementById("verses");
  const btn = document.getElementById("parablesToggle");

  // 🔒 Block if Stories mode is active
  if (showingStories) {
    showSoftAlert("📖 Please turn off Stories mode before opening Parables.");
    return;
  }

  showingParables = !showingParables;

  if (showingParables) {
    btn.textContent = "📜 Bible";
    renderParables();
  } else {
    btn.textContent = "🕊️ Parables";
    loadVerses();
  }
}

/* ---------- RENDER PARABLES (LIST VIEW) ---------- */
function renderParables(filter = "") {
  const cont = document.getElementById("verses");
  cont.innerHTML = "";

  const title = document.createElement("h2");
  title.textContent = "Parables of Jesus";
  title.style.textAlign = "center";
  cont.appendChild(title);

  const filtered = bibleParables.filter(p =>
    p.title.toLowerCase().includes(filter.toLowerCase()) ||
    p.desc.toLowerCase().includes(filter.toLowerCase())
  );

  if (filtered.length === 0) {
    cont.innerHTML += `<p style="opacity:0.6;text-align:center;">No parables found for "${filter}".</p>`;
    return;
  }

  filtered.forEach(p => {
    const div = document.createElement("div");
    div.className = "story-item";
    div.innerHTML = `
      <b class="story-glow">${highlightSearchMatch(p.title, filter)}</b><br>
      <span style="opacity:0.9">${highlightSearchMatch(p.desc, filter)}</span>
    `;
    div.addEventListener("click", () => openParableDetail(p));
    cont.appendChild(div);
  });
}

/* ---------- OPEN SINGLE PARABLE VIEW ---------- */
function openParableDetail(parable) {
  showingSingleParable = true;
  const cont = document.getElementById("verses");
  cont.innerHTML = `
    <button id="backToParables" class="control-btn" style="margin-bottom:15px;">← Back to Parables</button>
    <h2 style="text-align:center;">${parable.title}</h2>
    <div class="story-full" style="line-height:1.8;font-size:1.05rem; max-height:66vh; overflow:auto; padding-right:8px;">
      <p>${parable.full}</p>
      <p style="font-style:italic; color:var(--muted); margin-top:10px;">✨ Reflection: ${parable.reflection}</p>
    </div>
  `;
  document.getElementById("backToParables").addEventListener("click", () => {
    showingSingleParable = false;
    renderParables();
  });
}
const bibleParables = [
  {
    title: "The Good Samaritan",
    desc: "A lesson on compassion that rises above division.",
    full: "Jesus told of a traveler attacked and left for dead. Religious men passed by, but a Samaritan—despised by the Jews—stopped, cared for his wounds, and ensured his recovery. Through this story, Jesus redefined 'neighbor' as anyone in need, not just those like us.",
    reflection: "Love that costs you something is the love that reflects God's heart."
  },
  {
    title: "The Prodigal Son",
    desc: "A Father’s love that restores the repentant.",
    full: "A restless son demanded his inheritance, squandered it in wild living, and returned home broken. Expecting rejection, he found a father running toward him, arms wide, robe ready. Grace celebrated what guilt had buried. This is the Father's joy when the lost come home.",
    reflection: "No failure can erase your invitation back to God."
  },
  {
    title: "The Lost Sheep",
    desc: "God’s pursuit of every wandering soul.",
    full: "A shepherd left ninety-nine sheep in safety to search for one that strayed. When he found it, he carried it home rejoicing. Heaven, Jesus said, celebrates one sinner who repents more than many who never strayed.",
    reflection: "You are never just a number to God—He knows your name."
  },
  {
    title: "The Lost Coin",
    desc: "Heaven rejoices over restoration.",
    full: "A woman misplaced one silver coin and searched until she found it. Her joy was complete, and she called friends to celebrate. Likewise, every soul reclaimed brings joy in heaven.",
    reflection: "God’s joy is tied to your return."
  },
  {
    title: "The Sower and the Seeds",
    desc: "The Word grows only where the heart is open.",
    full: "A farmer scattered seed: some fell on a path, some on rocky soil, some among thorns, and some on good ground. Only the last produced fruit. Jesus explained that God’s Word bears fruit where faith and perseverance take root.",
    reflection: "The soil of your heart decides the harvest of your life."
  },
  {
    title: "The Mustard Seed",
    desc: "Small faith with mighty potential.",
    full: "Jesus said the kingdom of God is like a mustard seed—tiny, yet when planted it becomes a tree that shelters many. Even a spark of faith, when nurtured, can move mountains.",
    reflection: "What seems small to you is enough for God to start something eternal."
  },
  {
    title: "The Yeast in the Dough",
    desc: "The kingdom works quietly but transforms completely.",
    full: "A woman mixed yeast into flour until it spread through all the dough. God’s kingdom changes hearts the same way—slowly, invisibly, but powerfully from within.",
    reflection: "Real transformation begins quietly in surrendered hearts."
  },
  {
    title: "The Hidden Treasure",
    desc: "The kingdom is worth everything we own.",
    full: "A man found treasure buried in a field. In joy, he sold everything to buy that field. Jesus showed that discovering God’s kingdom leads us to gladly surrender everything else.",
    reflection: "When you truly see the value of God’s kingdom, sacrifice feels like joy."
  },
  {
    title: "The Pearl of Great Price",
    desc: "The priceless worth of knowing God.",
    full: "A merchant searching for fine pearls found one of great value. He sold all he had to buy it. The kingdom of God is that pearl—worth every earthly possession to gain eternal life.",
    reflection: "Heaven’s riches outshine every earthly reward."
  },
  {
    title: "The Net Full of Fish",
    desc: "A glimpse of final judgment.",
    full: "Fishermen hauled in a net filled with every kind of fish, keeping the good and discarding the bad. Jesus likened this to the end of the age, when God separates the righteous from the wicked.",
    reflection: "Live ready for the day when all will be gathered and revealed."
  },
  {
    title: "The Ten Virgins",
    desc: "Be spiritually awake for the King’s arrival.",
    full: "Ten bridesmaids waited for the groom. Five were wise and brought extra oil; five were foolish and ran out. When the groom came, only the ready entered the celebration. Jesus warned to stay prepared for His coming.",
    reflection: "Keep your lamp burning; faith must stay alive between promises and fulfillment."
  },
  {
    title: "The Talents",
    desc: "Faithfulness turns opportunity into reward.",
    full: "A master gave servants different amounts of silver before leaving. Two invested and doubled their share; one buried his. When he returned, he rewarded diligence and condemned fear. God calls us to multiply what He entrusts.",
    reflection: "Heaven values effort born of faith more than success born of fear."
  },
  {
    title: "The Unforgiving Servant",
    desc: "Mercy received must become mercy given.",
    full: "A servant forgiven of an enormous debt refused to forgive another who owed him little. His master revoked his pardon. Jesus taught that those who receive grace must extend it freely.",
    reflection: "To live forgiven is to live forgiving."
  },
  {
    title: "The Workers in the Vineyard",
    desc: "Grace is not measured by hours but by heart.",
    full: "A landowner paid all his workers the same wage, whether they labored all day or just an hour. Those hired first complained, but the owner said his generosity harmed no one. God’s grace isn’t about fairness—it’s about mercy.",
    reflection: "Grace offends only those who forget how much they’ve been given."
  },
  {
    title: "The Two Builders",
    desc: "Your foundation determines your future.",
    full: "Two men built houses—one on rock, one on sand. The storm revealed what stood firm. Jesus showed that hearing and obeying His words is the only foundation that endures life’s storms.",
    reflection: "Faith that listens and acts will always stand."
  },
  {
    title: "The Rich Fool",
    desc: "A warning against living for self alone.",
    full: "A wealthy man planned to store more grain and enjoy his riches, but God said, 'Tonight your life will be required of you.' Jesus warned that life’s value isn’t in possessions but in being rich toward God.",
    reflection: "Greed builds barns; gratitude builds eternity."
  },
  {
    title: "The Pharisee and the Tax Collector",
    desc: "Humility attracts mercy.",
    full: "Two men prayed: a proud Pharisee bragged about his good deeds; a tax collector begged for mercy. Jesus said the humble man went home justified. God exalts those who lower themselves before Him.",
    reflection: "God listens more to broken honesty than to polished pride."
  },
  {
    title: "The Persistent Widow",
    desc: "Prayer that never quits moves heaven.",
    full: "A widow kept pleading with an unjust judge until he granted her justice. Jesus taught that persistence in prayer reveals trust that God hears and answers in His time.",
    reflection: "Faith that keeps knocking finds the door of grace open."
  },
  {
    title: "The Rich Man and Lazarus",
    desc: "Eternal realities beyond earthly wealth.",
    full: "A rich man lived in luxury while a beggar named Lazarus suffered at his gate. After death, their positions reversed. Jesus revealed that compassion neglected on earth cannot be reclaimed in eternity.",
    reflection: "Use today’s comfort to show tomorrow’s compassion."
  },
  {
    title: "The Wedding Banquet",
    desc: "Many are invited, but few prepare to attend.",
    full: "A king invited guests to his son’s wedding, but they refused. He invited others—both good and bad—until the hall was full. One came without proper clothing and was cast out. The invitation is grace; the garment is righteousness through faith.",
    reflection: "Being invited to God’s feast means dressing your life with obedience."
  },
  {
    title: "The Wise and Foolish Servants",
    desc: "Be faithful even when no one is watching.",
    full: "A master left his servants in charge and returned unexpectedly. Those who stayed diligent were rewarded; those who grew careless faced loss. Jesus taught that readiness isn’t about knowing the hour, but living faithfully every hour.",
    reflection: "Faithfulness in secret prepares you for honor in the open."
  },
  {
    title: "The Unjust Steward",
    desc: "Use worldly wealth to invest in eternal gain.",
    full: "A manager, about to be dismissed, cleverly reduced debts to secure future favor. Jesus used this to show that wisdom is using earthly resources to build eternal relationships.",
    reflection: "You can’t take wealth with you, but you can send it ahead by generosity."
  },
  {
    title: "The Two Sons",
    desc: "Obedience is proven by action, not intention.",
    full: "A father told two sons to work in his vineyard. One refused but later obeyed; the other agreed but never went. Jesus asked which did the will of the father. True obedience, He said, is found in changed hearts, not polite words.",
    reflection: "God values what you do more than what you promise."
  },
  {
    title: "The Ten Minas",
    desc: "Responsibility reveals trustworthiness.",
    full: "A nobleman gave each servant money to invest while he traveled. Upon return, he rewarded those who multiplied what they were given. Jesus showed that stewardship in small things leads to greater spiritual authority.",
    reflection: "What you do with little proves what you’d do with much."
  },
  {
    title: "The Vineyard Tenants",
    desc: "Rejecting God’s messengers leads to judgment.",
    full: "A landowner leased his vineyard to tenants who beat and killed the servants sent for harvest—and finally killed the owner’s son. Jesus warned that rejecting God’s Son forfeits His kingdom.",
    reflection: "God’s patience is long, but His justice is sure."
  },
  {
    title: "The Growing Seed",
    desc: "God’s work grows quietly in unseen ways.",
    full: "A farmer sowed seed and slept; without his knowing, the seed sprouted and matured. Jesus illustrated how God’s Word works in hidden processes, growing faith even when we can’t see it.",
    reflection: "Trust that God is working beneath the surface of your waiting."
  },
  {
    title: "The Barren Fig Tree",
    desc: "God’s patience invites repentance.",
    full: "A man found his fig tree fruitless for years. He wanted it cut down, but the gardener pleaded for one more year to tend it. Jesus revealed God’s mercy, offering us time to bear fruit before judgment.",
    reflection: "Every new day is a chance to grow where you once stood barren."
  },
  {
    title: "The Great Net",
    desc: "Every heart will one day be revealed.",
    full: "Jesus described fishermen drawing in all kinds of fish, sorting good from bad at the shore. It mirrored how at the end of the age, angels will separate the righteous from the wicked.",
    reflection: "Now is the time to let God shape your heart before it’s revealed."
  },
  {
    title: "The Lamp on a Stand",
    desc: "Faith is meant to shine, not hide.",
    full: "No one lights a lamp and hides it under a bowl. Jesus said our lives must shine so others may see God through us. Truth is not meant to be concealed, but displayed through love and good works.",
    reflection: "You are not the light itself—you are its reflection to the world."
  },
  {
    title: "The Friend at Midnight",
    desc: "Persistence in prayer moves heaven’s hand.",
    full: "A man knocked on his neighbor’s door at midnight asking for bread. Though reluctant, the friend gave in because of his persistence. Jesus taught us to keep asking, seeking, and knocking without giving up.",
    reflection: "God delights not in repetition, but in relentless trust."
  },
  {
    title: "The Wedding Garment",
    desc: "Grace invites us, but holiness clothes us.",
    full: "A guest entered the king’s banquet without proper garments and was cast out. Jesus warned that being invited isn’t enough; we must also wear the righteousness He offers.",
    reflection: "Don’t settle for being near the feast—be clothed for the kingdom."
  },
  {
    title: "The Two Debtors",
    desc: "Those forgiven much love much.",
    full: "Jesus told of two debtors—one owed much, one little. Both were forgiven. Which loved more? The one forgiven more. He taught that awareness of mercy fuels deeper love.",
    reflection: "You’ll love God most when you remember how much He’s erased."
  },
  {
    title: "The Persistent Friend",
    desc: "Faith that refuses to give up finds breakthrough.",
    full: "Jesus urged His followers to pray without fainting, telling of a man whose persistence opened a reluctant door. God is not reluctant, but He honors endurance in faith.",
    reflection: "Sometimes God delays answers to deepen our relationship, not deny our request."
  },
  {
    title: "The Pharisee’s Seat",
    desc: "Pride in religion blinds the heart to God.",
    full: "Jesus observed guests choosing the best seats at a feast. He advised taking the lowest seat, letting the host honor you later. God exalts humility and humbles pride.",
    reflection: "Sit low enough for God to lift you up Himself."
  },
  {
    title: "The Pearl and the Dragnet",
    desc: "Heaven’s gain outweighs earth’s trade.",
    full: "Jesus spoke of a merchant selling all to gain a priceless pearl and a fisherman gathering all fish, keeping only the good. Both teach that entering God’s kingdom requires letting go of all that’s lesser.",
    reflection: "You cannot clutch both earth’s treasures and heaven’s reward."
  },
  {
    title: "The Invitation to the Feast",
    desc: "God calls all, but few make room for Him.",
    full: "Those invited to a great feast made excuses—business, family, possessions. The host instead invited the poor and broken. Jesus warned that worldly distractions often rob us of divine encounters.",
    reflection: "If you’re too busy for God, you’ll miss the banquet He prepared for you."
  },
  {
    title: "The Seed and the Weeds",
    desc: "Good and evil grow together until the harvest.",
    full: "A farmer’s enemy sowed weeds among wheat. The servants wanted to pull them out, but the master said to wait until harvest to separate them. God’s wisdom allows both to grow until judgment day.",
    reflection: "Patience trusts that God knows the right time for every uprooting."
  },
  {
    title: "The Faithful Manager",
    desc: "Those trusted with little are proven for more.",
    full: "Jesus described a steward managing his master’s house. When the master returned, he rewarded faithfulness and punished neglect. Our daily diligence prepares us for eternal stewardship.",
    reflection: "Excellence in the small is preparation for eternity’s great."
  },
  {
    title: "The Rich Man’s Banquet",
    desc: "Generosity is God’s economy of blessing.",
    full: "A rich man hosted a feast but invited only the wealthy. Jesus said to invite the poor, the blind, and the lame—those who cannot repay—so God Himself will reward you.",
    reflection: "Love that gives without expecting return is heaven’s currency."
  },
  {
    title: "The Vine and the Branches",
    desc: "Connection to Christ is the source of all fruit.",
    full: "Jesus taught that He is the Vine and we are the branches. Apart from Him, we wither. Remaining in Him produces love, joy, and lasting fruit that glorifies the Father.",
    reflection: "Your purpose isn’t productivity—it’s connection. Fruit follows fellowship."
  }
];

/* ---------- VERSE OF THE DAY ---------- */
function showVerseOfDay() {
  const verseBox = document.getElementById("verseOfDay");
  const today = new Date().toDateString();
  const cached = JSON.parse(localStorage.getItem("verseOfDay"));
  if (cached && cached.date === today && cached.text) {
    verseBox.textContent = cached.text;
    return;
  }
  if (!bibleData.length) {
    verseBox.textContent = "Unable to load verse today.";
    return;
  }
  const rand = bibleData[Math.floor(Math.random() * bibleData.length)];
  const text = `${rand.book_name} ${rand.chapter}:${rand.verse} — ${cleanVerse(rand.text)}`;
  verseBox.textContent = text;
  localStorage.setItem("verseOfDay", JSON.stringify({ date: today, text }));
}

document.getElementById("searchInput").addEventListener("input", e => {
  const query = e.target.value.trim().toLowerCase();
  const cont = document.getElementById("verses");

  // If user is viewing stories
  if (showingStories && !showingSingleStory) {
    renderStories(query);
    return;
  }

  // If user is viewing parables
  if (showingParables && !showingSingleParable) {
    renderParables(query);
    return;
  }

  // If user is viewing miracles
  if (showingMiracles && !showingSingleMiracle) {
    renderMiracles(query);
    return;
  }

  // If no query, reload verses
  if (!query) {
    loadVerses();
    return;
  }

  // Search in Bible verses
  const matches = bibleData.filter(v =>
    v.text && v.text.toLowerCase().includes(query)
  );

  cont.innerHTML = "";
  if (matches.length === 0) {
    cont.innerHTML = `<p style="opacity:0.6">No results found for "${query}".</p>`;
    return;
  }

  matches.slice(0, 200).forEach(v => {
    const p = document.createElement("p");
    p.classList.add("verse");
    p.innerHTML = `<b>${v.book_name} ${v.chapter}:${v.verse}</b> — ${highlightSearchMatch(cleanVerse(v.text), query)}`;
    cont.appendChild(p);
  });
});

/* ---------- SIDEBAR SEARCH ---------- */
document.getElementById("highlightSearch").addEventListener("input", e => {
  renderHighlights(e.target.value.trim().toLowerCase());
});

document.getElementById("noteSearch").addEventListener("input", e => {
  renderNotes(e.target.value.trim().toLowerCase());
});
/* ---------- STATE CONTROL ---------- */
/* ---------- RESET ALL STATES ---------- */
/* ---------- RESET ALL STATES ---------- */
/* ---------- RESET ALL STATES ---------- */
/* ---------- TRUE SMOOTH TRANSITION HANDLER ---------- */
function smoothSwitch(callback) {
  const cont = document.getElementById("verses");

  // Start fade-out first
  cont.classList.add("fade-out");
  cont.classList.remove("fade-in");

  // Wait for fade-out to finish before swapping content
  setTimeout(() => {
    callback(); // actually change section (Bible, Stories, etc.)

    // Ensure DOM is ready before fade-in
    requestAnimationFrame(() => {
      cont.classList.remove("fade-out");
      cont.classList.add("fade-in");

      // Remove fade-in class after animation completes
      setTimeout(() => cont.classList.remove("fade-in"), 600);
    });
  }, 400); // content only changes AFTER fade-out ends
}

/* ---------- RESET ALL STATES ---------- */
function deactivateAll() {
  showingStories = false;
  showingSingleStory = false;
  showingParables = false;
  showingSingleParable = false;
  showingMiracles = false;
  showingSingleMiracle = false;

  document.getElementById("storiesToggle").textContent = "📖 Stories";
  document.getElementById("parablesToggle").textContent = "🕊️ Parables";
  document.getElementById("miraclesToggle").textContent = "✨ Miracles";
}

/* ---------- STORIES ---------- */
function toggleStories() {
  const btn = document.getElementById("storiesToggle");

  if (showingStories) {
    showingStories = false;
    btn.textContent = "📖 Stories";
    loadVerses();
    return;
  }

  deactivateAll();
  showingStories = true;
  btn.textContent = "📜 Bible";
  renderStories();
}

/* ---------- PARABLES ---------- */
function toggleParables() {
  const btn = document.getElementById("parablesToggle");

  if (showingParables) {
    showingParables = false;
    btn.textContent = "🕊️ Parables";
    loadVerses();
    return;
  }

  deactivateAll();
  showingParables = true;
  btn.textContent = "📜 Bible";
  renderParables();
}

/* ---------- MIRACLES ---------- */
function toggleMiracles() {
  const btn = document.getElementById("miraclesToggle");

  if (showingMiracles) {
    showingMiracles = false;
    btn.textContent = "✨ Miracles";
    loadVerses();
    return;
  }

  deactivateAll();
  showingMiracles = true;
  btn.textContent = "📜 Bible";
  renderMiracles();
}

/* ---------- EVENT LISTENERS ---------- */
document.getElementById("storiesToggle").addEventListener("click", toggleStories);
document.getElementById("parablesToggle").addEventListener("click", toggleParables);
document.getElementById("miraclesToggle").addEventListener("click", toggleMiracles);



/* ---------- MIRACLES TOGGLE ---------- */
document.getElementById("miraclesToggle").addEventListener("click", toggleMiracles);

let showingMiracles = false;
let showingSingleMiracle = false;

function toggleMiracles() {
  const cont = document.getElementById("verses");
  const btn = document.getElementById("miraclesToggle");

  // If it's already showing miracles → turn it off and go back to Bible
  if (showingMiracles) {
    showingMiracles = false;
    btn.textContent = "✨ Miracles";
    loadVerses();
    return;
  }

  // Otherwise, deactivate others first and enable miracles
  deactivateAll();
  showingMiracles = true;
  btn.textContent = "📜 Bible";
  renderMiracles();
}


/* ---------- RENDER MIRACLES ---------- */
function renderMiracles(filter = "") {
  const cont = document.getElementById("verses");
  cont.innerHTML = "";

  const title = document.createElement("h2");
  title.textContent = "Miracles of Jesus";
  title.style.textAlign = "center";
  cont.appendChild(title);

  const filtered = bibleMiracles.filter(m =>
    m.title.toLowerCase().includes(filter.toLowerCase()) ||
    m.desc.toLowerCase().includes(filter.toLowerCase())
  );

  if (filtered.length === 0) {
    cont.innerHTML += `<p style="opacity:0.6;text-align:center;">No miracles found for "${filter}".</p>`;
    return;
  }

  filtered.forEach(m => {
    const div = document.createElement("div");
    div.className = "story-item";
    div.innerHTML = `
      <b class="story-glow">${highlightSearchMatch(m.title, filter)}</b><br>
      <span style="opacity:0.9">${highlightSearchMatch(m.desc, filter)}</span>
    `;
    div.addEventListener("click", () => openMiracleDetail(m));
    cont.appendChild(div);
  });
}

/* ---------- OPEN SINGLE MIRACLE ---------- */
function openMiracleDetail(miracle) {
  showingSingleMiracle = true;
  const cont = document.getElementById("verses");
  cont.innerHTML = `
    <button id="backToMiracles" class="control-btn" style="margin-bottom:15px;">← Back to Miracles</button>
    <h2 style="text-align:center;">${miracle.title}</h2>
    <div class="story-full" style="line-height:1.8;font-size:1.05rem; max-height:66vh; overflow:auto; padding-right:8px;">
      <p>${miracle.full}</p>
      <p style="font-style:italic; color:var(--muted); margin-top:10px;">✨ Reflection: ${miracle.reflection}</p>
    </div>
  `;
  document.getElementById("backToMiracles").addEventListener("click", () => {
    showingSingleMiracle = false;
    renderMiracles();
  });
}

/* ---------- MIRACLE DATA ---------- */
const bibleMiracles = [
  {
    title: "Turning Water into Wine",
    desc: "Jesus’ first recorded miracle at a wedding in Cana.",
    full: "At a wedding feast in Cana, the wine ran out. Mary turned to Jesus, and though He said His hour had not yet come, He told the servants to fill jars with water. When they drew it out, it had become wine — the finest of the celebration. It was a quiet beginning to His public ministry, showing His compassion and divine authority.",
    reflection: "When you invite Jesus into your celebration, He transforms the ordinary into the extraordinary."
  },
  {
    title: "Feeding the Five Thousand",
    desc: "A miracle of provision from little offering.",
    full: "With only five loaves and two fish, Jesus fed a multitude. He blessed the meal, broke it, and distributed it. Everyone ate and was filled — with twelve baskets of leftovers. His miracle reminds us that scarcity is no obstacle to divine abundance.",
    reflection: "When surrendered to Jesus, your little becomes more than enough."
  },
  {
    title: "Healing the Blind Man",
    desc: "Restoring sight to reveal the light of the world.",
    full: "Jesus encountered a man blind from birth. He made mud with His saliva, applied it to the man’s eyes, and told him to wash in the Pool of Siloam. The man obeyed — and returned seeing. Jesus revealed that He is the true Light who opens eyes both physically and spiritually.",
    reflection: "Faith obeys before it fully sees — and then sight comes."
  },
  {
    title: "Raising Lazarus",
    desc: "Life conquers death by the voice of Christ.",
    full: "After Lazarus had been dead four days, Jesus arrived at the tomb. He wept, prayed, and then called, 'Lazarus, come forth!' The dead man emerged alive, wrapped in grave clothes. This miracle foreshadowed Christ’s own resurrection power.",
    reflection: "Even in your dead places, His voice can call forth life again."
  },
  {
    title: "Calming the Storm",
    desc: "Commanding creation with a word.",
    full: "As His disciples panicked during a fierce storm, Jesus stood and rebuked the wind and waves: 'Peace, be still.' Instantly, the sea grew calm. The men marveled, realizing even nature obeys Him.",
    reflection: "No storm is greater than the One who created the sea."
  },
  {
    title: "Walking on Water",
    desc: "Faith that steps beyond fear.",
    full: "In the darkness before dawn, Jesus came walking on the sea toward His disciples. Peter stepped out to meet Him, but when fear overtook faith, he began to sink. Jesus reached out, lifted him, and calmed the waves once more.",
    reflection: "When you fix your eyes on Jesus, what was impossible becomes possible."
  },
  {
    title: "Healing the Paralytic",
    desc: "Forgiveness before physical restoration.",
    full: "Four friends lowered a paralyzed man through a roof to reach Jesus. Seeing their faith, He first forgave the man’s sins — then told him to rise and walk. He stood, healed completely. This showed that Christ’s authority reaches both body and soul.",
    reflection: "True healing begins when the heart is made whole."
  },
  {
    title: "The Resurrection",
    desc: "The greatest miracle of all — life triumphing over death.",
    full: "On the third day after the crucifixion, Jesus rose from the grave. The stone was rolled away, the tomb was empty, and hope was reborn. His resurrection is the foundation of all faith — the proof that death has no final word.",
    reflection: "Because He lives, no ending is truly the end."
  }
];


/* ---------- INIT ---------- */
renderHighlights();
renderNotes();
