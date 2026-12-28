const $ = (selector) => document.querySelector(selector);
const titleInput = $("#noteTitle");
const contentInput = $("#noteContent");
const notesList = $("#notesList");
const statusLabel = $("#documentStatus");
const STORAGE_KEY = "rurampaste-notes-v1";

let notes = loadNotes();
let activeNoteId = null;
let toastTimer;

function loadNotes() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistNotes() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
}

function updateCount() {
  const text = contentInput.value;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  $("#wordCount").textContent = `${words} words · ${text.length} characters`;
}

function newNote() {
  activeNoteId = null;
  titleInput.value = "";
  contentInput.value = "";
  statusLabel.textContent = "New note";
  updateCount();
  titleInput.focus();
}

function saveNote() {
  const title = titleInput.value.trim() || "Untitled note";
  const content = contentInput.value;
  if (!content.trim() && !titleInput.value.trim()) {
    showToast("Write something before saving.");
    contentInput.focus();
    return;
  }

  const now = new Date().toISOString();
  if (activeNoteId) {
    const index = notes.findIndex(note => note.id === activeNoteId);
    if (index !== -1) notes[index] = { ...notes[index], title, content, updatedAt: now };
    else activeNoteId = null;
  }
  if (!activeNoteId) {
    activeNoteId = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));
    notes.unshift({ id: activeNoteId, title, content, updatedAt: now });
  }

  persistNotes();
  renderNotes();
  statusLabel.textContent = "Saved in this browser";
  showToast("Note saved on this device.");
}

function renderNotes() {
  $("#noteCount").textContent = `${notes.length} ${notes.length === 1 ? "note" : "notes"}`;
  if (!notes.length) {
    notesList.innerHTML = '<p class="empty-state">No saved notes yet. Write something and select Save note.</p>';
    return;
  }

  notesList.replaceChildren();
  notes.forEach(note => {
    const card = document.createElement("article");
    card.className = "note-card";
    card.tabIndex = 0;
    const heading = document.createElement("h3");
    heading.textContent = note.title || "Untitled note";
    const preview = document.createElement("p");
    preview.textContent = note.content || "No text";
    const date = document.createElement("small");
    date.textContent = `Updated ${new Date(note.updatedAt).toLocaleString()}`;
    card.append(heading, preview, date);
    card.addEventListener("click", () => openNote(note.id));
    card.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openNote(note.id);
      }
    });
    notesList.append(card);
  });
}

function openNote(id) {
  const note = notes.find(item => item.id === id);
  if (!note) return;
  activeNoteId = note.id;
  titleInput.value = note.title;
  contentInput.value = note.content;
  statusLabel.textContent = "Editing saved note";
  updateCount();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function copyText() {
  const text = [titleInput.value, contentInput.value].filter(Boolean).join("\n\n");
  if (!text) return showToast("Nothing to copy.");
  try {
    await navigator.clipboard.writeText(text);
    showToast("Text copied.");
  } catch {
    contentInput.focus();
    contentInput.select();
    showToast("Select and copy the text manually.");
  }
}

async function shareNote() {
  const title = titleInput.value.trim() || "Untitled note";
  const content = contentInput.value;
  if (!content.trim() && !titleInput.value.trim()) return showToast("Write something before sharing.");

  // The text is encoded in the URL fragment; no server stores the shared content.
  const payload = btoa(unescape(encodeURIComponent(JSON.stringify({ title, content }))));
  const url = new URL(window.location.href);
  url.hash = "share=" + payload;
  try {
    await navigator.clipboard.writeText(url.toString());
    showToast("Share link copied. Anyone with it can read the text.");
  } catch {
    window.prompt("Copy this share link:", url.toString());
  }
}

function loadSharedNote() {
  const match = window.location.hash.match(/^#share=(.+)$/);
  if (!match) return;
  try {
    const decoded = decodeURIComponent(escape(atob(match[1])));
    const shared = JSON.parse(decoded);
    if (typeof shared.title !== "string" || typeof shared.content !== "string") return;
    titleInput.value = shared.title;
    contentInput.value = shared.content;
    activeNoteId = null;
    statusLabel.textContent = "Shared text · not saved";
    updateCount();
    showToast("Shared text opened. Save it to keep a local copy.");
  } catch {
    showToast("This share link is invalid or incomplete.");
  }
}

function toggleTheme() {
  const light = document.documentElement.classList.toggle("light");
  localStorage.setItem("rurampaste-theme", light ? "light" : "dark");
}

$("#saveBtn").addEventListener("click", saveNote);
$("#newNoteBtn").addEventListener("click", newNote);
$("#copyBtn").addEventListener("click", copyText);
$("#shareBtn").addEventListener("click", shareNote);
$("#themeToggle").addEventListener("click", toggleTheme);
contentInput.addEventListener("input", updateCount);
titleInput.addEventListener("input", () => {
  if (activeNoteId) statusLabel.textContent = "Unsaved changes";
});

if (localStorage.getItem("rurampaste-theme") === "light") {
  document.documentElement.classList.add("light");
}
renderNotes();
updateCount();
loadSharedNote();
