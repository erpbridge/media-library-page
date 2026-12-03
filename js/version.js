// Shown next to the page title and on the Settings tab so the owner can say which build is on screen.
// Bump the letter (or the date) with every push that changes the page.
export const VERSION = '2026.12.03-a';
const tag = document.getElementById('ver');
if (tag) tag.textContent = '(' + VERSION + ')';
