import type { MaterialsQuote, QuoteLine } from "@/lib/quote";
import { catalogueCell, getPdfDocuments, visibleFields } from "@/lib/pdf-documents";

/**
 * Rendu HTML du tableau des lignes de devis pour les e-mails.
 *
 * Fonction pure (pas de `server-only`) afin d'être testable et partagée par
 * les deux e-mails (admin Nicolas + confirmation client). Le niveau de détail
 * est aligné sur le PDF : article, quantité, prix unitaire HTVA, total ligne.
 */

function eur(amount: number): string {
  return new Intl.NumberFormat("fr-BE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function htmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const TD = "padding:8px 6px;border-bottom:1px solid #e3ddd2;vertical-align:top;";
const TH =
  "padding:6px;border-bottom:2px solid #e3ddd2;text-align:left;font-size:12px;color:#5b6b61;text-transform:uppercase;letter-spacing:.03em;";

function lineRow(line: QuoteLine, columns: { id: string; label: string }[]): string {
  return `<tr>${columns
    .map((column) => {
      const align = column.id === "prix" || column.id === "total" ? "text-align:right;" : "";
      const weight = column.id === "denomination" || column.id === "total" ? "font-weight:bold;" : "";
      return `<td style="${TD}${align}${weight}white-space:nowrap;">${htmlEscape(catalogueCell(line, column.id, eur))}</td>`;
    })
    .join("")}</tr>`;
}

/** Tableau complet (en-têtes + lignes + total estimatif HTVA). */
export function renderQuoteLinesTable(quote: MaterialsQuote): string {
  const columns = visibleFields(getPdfDocuments().catalogue, "lignes").map((field) => ({ id: field.id, label: field.label }));
  const rows = quote.lines.map((line) => lineRow(line, columns)).join("");
  // Si toutes les lignes sont "sur demande", le total à 0,00 € serait trompeur.
  const totalDisplay =
    quote.totalHTVA === 0 && quote.hasOnRequest
      ? "Sur demande"
      : eur(quote.totalHTVA);
  const onRequestNote =
    quote.hasOnRequest && quote.totalHTVA > 0
      ? `<tr><td colspan="4" style="padding:4px 6px;font-size:12px;color:#5b6b61;">Certains articles sont sur demande et ne sont pas inclus dans ce total.</td></tr>`
      : "";
  const totalLabel = visibleFields(getPdfDocuments().catalogue, "pied").find((field) => field.id === "total")?.label || "Total estimatif HTVA";
  const showTotal = visibleFields(getPdfDocuments().catalogue, "pied").some((field) => field.id === "total");
  return `<table style="width:100%;border-collapse:collapse;font-size:14px;margin:12px 0;">
    <thead>
      <tr>
        ${columns.map((column) => `<th style="${TH}${column.id === "prix" || column.id === "total" ? "text-align:right;" : ""}">${htmlEscape(column.label)}</th>`).join("")}
      </tr>
    </thead>
    <tbody>
      ${rows}
      ${showTotal ? `<tr>
        <td colspan="${Math.max(columns.length - 1, 1)}" style="padding:10px 6px;font-weight:bold;">${htmlEscape(totalLabel)}</td>
        <td style="padding:10px 6px;text-align:right;font-weight:bold;color:#1e3d29;">${totalDisplay}</td>
      </tr>` : ""}
      ${onRequestNote}
    </tbody>
  </table>`;
}
