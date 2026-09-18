import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path: string) => readFile(path, "utf8");

test("mobile layout replaces wide invoice rows with responsive cards", async () => {
  const [css, dashboard, invoices, quotes] = await Promise.all([
    read("src/app/globals.css"),
    read("src/app/companies/[companyId]/page.tsx"),
    read("src/app/companies/[companyId]/invoices/page.tsx"),
    read("src/app/companies/[companyId]/quotes/page.tsx"),
  ]);

  assert.match(css, /@media \(max-width: 760px\)[\s\S]*\.responsive-data-table tbody/);
  assert.match(css, /content: attr\(data-label\)/);
  assert.doesNotMatch(css, /\.line-item\s*\{\s*min-width:\s*850px/);
  for (const source of [dashboard, invoices, quotes]) {
    assert.match(source, /responsive-data-table/);
    assert.match(source, /data-label=/);
  }
});

test("invoice and quote line editors expose mobile field labels", async () => {
  const [invoiceEditor, quoteEditor, css] = await Promise.all([
    read("src/components/invoice-editor.tsx"),
    read("src/components/quote-editor.tsx"),
    read("src/app/globals.css"),
  ]);

  for (const source of [invoiceEditor, quoteEditor]) {
    assert.match(source, /className="line-field line-description"/);
    assert.match(source, /<span>Količina<\/span>/);
    assert.match(source, /className="line-total"/);
  }
  assert.match(css, /\.line-field > span,[\s\S]*\.line-total > span/);
  assert.match(css, /\.line-list\s*\{\s*overflow:\s*visible/);
});

test("destructive company controls remain usable on narrow touch screens", async () => {
  const [css, deletionForm] = await Promise.all([
    read("src/app/globals.css"),
    read("src/components/delete-company-form.tsx"),
  ]);

  assert.match(css, /\.company-danger-card\s*\{[\s\S]*max-width:\s*900px;[\s\S]*padding:\s*24px/);
  assert.match(css, /\.company-danger-card > \.danger-button\s*\{[\s\S]*width:\s*100%/);
  assert.match(css, /\.delete-invoice-form input,[\s\S]*font-size:\s*16px/);
  assert.match(deletionForm, /confirmation\.trim\(\) !== taxNumber/);
});
