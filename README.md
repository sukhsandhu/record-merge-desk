# Record Merge Desk

Combine two independently edited copies of a spreadsheet in a browser. The original file is the common starting point. Changes to different cells are combined automatically. When people change the same cell differently, you see the original and both proposed values side by side and choose what goes into the result.

**[Download Record Merge Desk (ZIP)](https://github.com/sukhsandhu/record-merge-desk/archive/refs/heads/main.zip)**, extract it and open **record-merge-desk.html** in a desktop browser. Choose **Load example** to try it immediately. You can copy that single HTML file to another computer. The app works offline and reads the files you choose into browser memory. Closing the page discards the session.

## When it helps

A volunteer moves a projector from the hall to the studio while a colleague assigns a new custodian in a second register. Both edits should survive. If one volunteer deletes a camera while the other updates its custodian, the reviewer needs to see the whole row before deciding. The included equipment example covers both situations. The same workflow works for stocktakes, supplier lists and event rosters that use stable record IDs.

## Try the example

1. Select **Load example**. Five distinct equipment IDs appear across the three versions. Two decisions need review.
2. For microphone **102**, choose the location **Stage** from Copy B. For camera **103**, choose the absent row from Copy A to accept the deletion.
3. Export the merged CSV. Projector **101** now has both the new location **Studio** and new custodian **Rae**. The new tripod is present and the camera has been removed.
4. Export the JSON change log to keep the field choices and before/after rows with your handover. This file includes the changed records themselves.

## Use real data

- Export all three sheets as UTF-8 CSV using the same column names. Column order can differ. Use the unedited original as the first file.
- Choose a stable, unique, nonempty key such as an asset number. A changed key is treated as deleting one record and adding another. The tool reports duplicate keys or incompatible schemas before merging.
- Edits and insertions made on one side pass through. Identical changes on both sides need no review. Competing insertions under the same key and delete-versus-edit cases require a row decision. Independent edits to an existing row merge at cell level.
- Row order follows the original, then new rows from A, then B. Values retain whitespace, quoted commas, multiline text, leading zeroes and empty strings. CSV carries no spreadsheet formatting, formulas are preserved as text values in the file, and spreadsheet programs may interpret them when opened. Import identifier columns as text to preserve leading zeroes.
- Resolve every flagged difference to enable export. The inputs are never overwritten. This version expects comma-delimited UTF-8 text, one header and a single key column. Review in manageable batches for very large files.

## Develop locally

Open `index.html` from a checkout. With Node.js 18 or later, run `node --test test.cjs` for the merge fixtures and `node build.cjs` to rebuild the downloadable standalone copy. There are no runtime dependencies or external assets.

Maintained by Sukh Sandhu. [MIT license](LICENSE).
