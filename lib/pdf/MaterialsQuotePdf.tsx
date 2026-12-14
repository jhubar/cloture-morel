import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
} from "@react-pdf/renderer";
import type { MaterialsQuote } from "@/lib/quote";
import { catalogueCell, fieldEnabled, getPdfDocuments, visibleFields } from "@/lib/pdf-documents";
import { formatEURForPdf } from "@/lib/format";
import { site } from "@/lib/site";

const colors = {
  forest: "#1e3d29",
  forestMid: "#2e5a3c",
  terracotta: "#a8521e",
  bark: "#232b25",
  muted: "#5b6b61",
  sand: "#faf7f2",
  border: "#e3ddd2",
};

const styles = StyleSheet.create({
  page: {
    paddingTop: 40,
    paddingBottom: 56,
    paddingHorizontal: 40,
    fontSize: 10,
    color: colors.bark,
    fontFamily: "Helvetica",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 24,
    borderBottomWidth: 2,
    borderBottomColor: colors.forest,
    paddingBottom: 14,
  },
  brand: { fontSize: 18, fontFamily: "Helvetica-Bold", color: colors.forest },
  brandSub: { fontSize: 9, color: colors.muted, marginTop: 2 },
  docMeta: { textAlign: "right" },
  docTitle: { fontSize: 14, fontFamily: "Helvetica-Bold", color: colors.terracotta },
  docRef: { fontSize: 9, color: colors.muted, marginTop: 3 },
  twoCol: { flexDirection: "row", justifyContent: "space-between", marginBottom: 22 },
  block: { width: "48%" },
  blockTitle: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: colors.forestMid,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  line: { marginBottom: 2 },
  muted: { color: colors.muted },
  tableHead: {
    flexDirection: "row",
    backgroundColor: colors.forest,
    color: "#ffffff",
    paddingVertical: 6,
    paddingHorizontal: 6,
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
  },
  row: {
    flexDirection: "row",
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  cReference: { width: "44%" },
  cQty: { width: "14%", textAlign: "right" },
  cUnit: { width: "20%", textAlign: "right" },
  cTotal: { width: "22%", textAlign: "right" },
  category: { fontSize: 8, color: colors.muted, marginTop: 1 },
  totals: { marginTop: 16, alignItems: "flex-end" },
  totalRow: { flexDirection: "row", width: 220, justifyContent: "space-between", paddingVertical: 3 },
  totalLabel: { color: colors.muted },
  grandTotal: {
    flexDirection: "row",
    width: 220,
    justifyContent: "space-between",
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.forest,
  },
  grandTotalValue: { fontSize: 13, fontFamily: "Helvetica-Bold", color: colors.forest },
  note: { marginTop: 18, fontSize: 8, color: colors.muted, lineHeight: 1.5 },
  message: {
    marginTop: 16,
    padding: 10,
    backgroundColor: colors.sand,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 4,
  },
  footer: {
    position: "absolute",
    bottom: 28,
    left: 40,
    right: 40,
    textAlign: "center",
    fontSize: 8,
    color: colors.muted,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
  },
});

export function MaterialsQuotePdf({ quote }: { quote: MaterialsQuote }) {
  const { customer } = quote;
  const fullName = `${customer.firstName} ${customer.lastName}`;
  const layout = getPdfDocuments().catalogue;
  const header = visibleFields(layout, "en-tete");
  const buyer = visibleFields(layout, "demandeur");
  const seller = visibleFields(layout, "fournisseur");
  const columns = visibleFields(layout, "lignes");
  const show = (zoneId: string, fieldId: string) => fieldEnabled(layout, zoneId, fieldId);
  const title = header.find((field) => field.id === "titre")?.label || "DEMANDE DE DEVIS";
  const buyerValue: Record<string, string> = {
    nom: fullName,
    societe: customer.company ?? "",
    tva: customer.vatNumber ? `TVA : ${customer.vatNumber}` : "",
    adresse: customer.address,
    email: customer.email,
    telephone: customer.phone,
  };
  const sellerValue: Record<string, string> = {
    nom: site.name,
    adresse: `${site.address.street}, ${site.address.city}`,
    email: site.email,
    telephone: site.phone,
    tva: `TVA : ${site.vatNumber}`,
  };

  return (
    <Document
      title={`Devis matériaux ${quote.reference}`}
      author={site.name}
      subject="Demande de devis matériaux"
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            {show("en-tete", "marque") ? <Text style={styles.brand}>{site.name}</Text> : null}
            {show("en-tete", "slogan") ? <Text style={styles.brandSub}>{site.tagline}</Text> : null}
            {show("en-tete", "adresse") ? (
              <Text style={styles.brandSub}>
                {site.address.street}, {site.address.city}
              </Text>
            ) : null}
          </View>
          <View style={styles.docMeta}>
            {show("en-tete", "titre") ? <Text style={styles.docTitle}>{title}</Text> : null}
            {show("en-tete", "reference") ? <Text style={styles.docRef}>Réf. {quote.reference}</Text> : null}
            {show("en-tete", "date") ? <Text style={styles.docRef}>{quote.date}</Text> : null}
          </View>
        </View>

        <View style={styles.twoCol}>
          <View style={styles.block}>
            {buyer.length > 0 ? <Text style={styles.blockTitle}>Demandeur</Text> : null}
            {buyer.map((field) =>
              buyerValue[field.id] ? (
                <Text key={field.id} style={styles.line}>
                  {buyerValue[field.id]}
                </Text>
              ) : null,
            )}
          </View>
          <View style={styles.block}>
            {seller.length > 0 ? <Text style={styles.blockTitle}>Fournisseur</Text> : null}
            {seller.map((field) =>
              sellerValue[field.id] ? (
                <Text key={field.id} style={styles.line}>
                  {sellerValue[field.id]}
                </Text>
              ) : null,
            )}
          </View>
        </View>

        {columns.length > 0 ? (
          <View style={styles.tableHead}>
            {columns.map((field) => (
              <Text key={field.id} style={{ width: `${100 / columns.length}%`, textAlign: field.id === "denomination" || field.id === "gamme" || field.id === "dimension" || field.id === "conditionnement" ? "left" : "right" }}>
                {field.label}
              </Text>
            ))}
          </View>
        ) : null}
        {quote.lines.map((line, i) => (
          <View key={i} style={styles.row} wrap={false}>
            {columns.map((field) => (
              <Text key={field.id} style={{ width: `${100 / columns.length}%`, textAlign: field.id === "denomination" || field.id === "gamme" || field.id === "dimension" || field.id === "conditionnement" ? "left" : "right" }}>
                {catalogueCell(line, field.id, formatEURForPdf)}
              </Text>
            ))}
          </View>
        ))}

        {show("pied", "total") ? (
          <View style={styles.totals}>
            <View style={styles.grandTotal}>
              <Text style={{ fontFamily: "Helvetica-Bold" }}>{visibleFields(layout, "pied").find((field) => field.id === "total")?.label}</Text>
              <Text style={styles.grandTotalValue}>{formatEURForPdf(quote.totalHTVA)}</Text>
            </View>
          </View>
        ) : null}

        {show("pied", "message") && quote.customer.message ? (
          <View style={styles.message}>
            <Text style={styles.blockTitle}>{visibleFields(layout, "pied").find((field) => field.id === "message")?.label}</Text>
            <Text>{quote.customer.message}</Text>
          </View>
        ) : null}

        {show("pied", "mention") ? (
          <Text style={styles.note}>
            {quote.taxNote}. Ce document est une demande de devis sans engagement et ne
            constitue pas une commande ni une facture. Les prix « sur demande » ne sont
            pas inclus dans le total estimatif et vous seront communiqués séparément.
            {quote.hasOnRequest
              ? " Certaines références de cette sélection sont au prix « sur demande »."
              : ""}{" "}
            Les tarifs et disponibilités sont confirmés par Clôtures Morel dans le devis officiel.
          </Text>
        ) : null}

        {show("pied", "pied") ? (
          <Text style={styles.footer} fixed>
            {site.name} — {site.tagline} · {site.email} · {site.phone}
          </Text>
        ) : null}
      </Page>
    </Document>
  );
}
