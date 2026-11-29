// Where the private library data lives. Change only if the data repo moves.
export const CONFIG = {
  owner: 'erpbridge',
  repo: 'media-library',
  branch: 'main',
  dataDir: 'data', // top-level data/*.txt files are schema files
  extraFiles: ['data/identifiers/identifiers.txt'], // Title | Media Type | Field | Value (IMDb, snooze fields, ...)
};
