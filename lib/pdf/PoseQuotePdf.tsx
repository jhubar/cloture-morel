import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { fieldEnabled, getPdfDocuments, poseBlocks, visibleFields } from "@/lib/pdf-documents";
import { site } from "@/lib/site";
import type { InstallationQuoteInput } from "@/lib/validation";

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 10, color: "#232b25", fontFamily: "Helvetica" },
  brand: { fontSize: 18, fontFamily: "Helvetica-Bold", color: "#1e3d29" },
  muted: { fontSize: 9, color: "#5b6b61", marginTop: 2 },
  title: { fontSize: 14, fontFamily: "Helvetica-Bold", color: "#a8521e", marginTop: 12 },
  block: { marginTop: 14 },
  blockTitle: { fontSize: 9, fontFamily: "Helvetica-Bold", color: "#2e5a3c", textTransform: "uppercase", marginBottom: 4 },
  line: { marginBottom: 2 },
  row: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#e3ddd2", paddingVertical: 4 },
  head: { flexDirection: "row", backgroundColor: "#1e3d29", color: "#ffffff", paddingVertical: 5, paddingHorizontal: 4 },
  cell: { flex: 1, paddingHorizontal: 4 },
  footer: { position: "absolute", bottom: 28, left: 40, right: 40, fontSize: 8, color: "#5b6b61", textAlign: "center" },
});

export function PoseQuotePdf({ data }: { data: InstallationQuoteInput }) {
  const layout = getPdfDocuments().pose;
  const header = visibleFields(layout, "en-tete");
  const title = header.find((field) => field.id === "titre")?.label || "DEMANDE DE DEVIS POSE";
  const blocks = poseBlocks(data, layout);
  const showFooter = fieldEnabled(layout, "pied", "pied");

  return (
    <Document title={title} author={site.name}>
      <Page size="A4" style={styles.page}>
        {fieldEnabled(layout, "en-tete", "marque") ? <Text style={styles.brand}>{site.name}</Text> : null}
        {fieldEnabled(layout, "en-tete", "slogan") ? <Text style={styles.muted}>{site.tagline}</Text> : null}
        {fieldEnabled(layout, "en-tete", "adresse") ? (
          <Text style={styles.muted}>{site.address.street}, {site.address.city}</Text>
        ) : null}
        {fieldEnabled(layout, "en-tete", "titre") ? <Text style={styles.title}>{title}</Text> : null}
        {fieldEnabled(layout, "en-tete", "date") ? (
          <Text style={styles.muted}>{new Date().toLocaleDateString("fr-BE", { day: "2-digit", month: "long", year: "numeric" })}</Text>
        ) : null}
        {blocks.map((block) => (
          <View key={block.title} style={styles.block}>
            <Text style={styles.blockTitle}>{block.title}</Text>
            {block.lines.map((line) => (
              <Text key={line.label} style={styles.line}>{line.label} : {line.value}</Text>
            ))}
            {block.columns.length > 0 ? (
              <View>
                <View style={styles.head}>
                  {block.columns.map((column) => (
                    <Text key={column.id} style={styles.cell}>{column.label}</Text>
                  ))}
                </View>
                {block.rows.map((row, index) => (
                  <View key={index} style={styles.row}>
                    {row.map((cell, cellIndex) => (
                      <Text key={cellIndex} style={styles.cell}>{cell || "—"}</Text>
                    ))}
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        ))}
        {showFooter ? (
          <Text style={styles.footer}>{site.name} — {site.tagline} · {site.email} · {site.phone}</Text>
        ) : null}
      </Page>
    </Document>
  );
}
