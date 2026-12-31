/** What a tool opens: the filter of the file window, and which words from `t.files` to use. */
export const opens = {
  photographs: { accept: "image/jpeg,image/png,image/webp", choose: "choosePhotographs", add: "addPhotographs", formats: "images", folder: false },
  files: { accept: undefined, choose: "choose", add: "add", formats: "files", folder: true },
  archives: { accept: ".zip,application/zip", choose: "chooseArchives", add: "addArchives", formats: "archives", folder: false },
  pdfs: { accept: ".pdf,application/pdf", choose: "choosePdfs", add: "addPdfs", formats: "pdfs", folder: false },
  onePdf: { accept: ".pdf,application/pdf", choose: "choosePdf", add: "choosePdf", formats: "onePdf", folder: false },
  csv: { accept: ".csv,.tsv,.txt,text/csv", choose: "chooseCsv", add: "addCsv", formats: "csv", folder: false },
  workbooks: { accept: ".xlsx", choose: "chooseWorkbooks", add: "addWorkbooks", formats: "workbooks", folder: false },
  tables: { accept: ".csv,.tsv,.txt,text/csv,.xlsx", choose: "chooseTables", add: "addTables", formats: "tables", folder: false },
  twoTables: { accept: ".csv,.tsv,.txt,text/csv,.xlsx", choose: "chooseTwoTables", add: "addSecondTable", formats: "twoTables", folder: false },
  json: { accept: ".json,.jsonc,.txt,application/json", choose: "chooseJson", add: "addJson", formats: "json", folder: false, paste: "pasted.json" },
  jsonAndSchema: { accept: ".json,.jsonc,.txt,application/json", choose: "chooseJsonAndSchema", add: "addJson", formats: "json", folder: false, paste: "pasted.json" },
  twoJson: { accept: ".json,.jsonc,.txt,application/json", choose: "chooseTwoJson", add: "addSecondTable", formats: "twoJson", folder: false, paste: "pasted.json" },
  onePicture: { accept: "image/jpeg,image/png,image/webp", choose: "choosePicture", add: "choosePicture", formats: "onePicture", folder: false },
} as const;

export type Opens = keyof typeof opens;
