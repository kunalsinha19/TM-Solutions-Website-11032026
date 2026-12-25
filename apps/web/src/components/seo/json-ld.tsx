// A plain <script>, so the data is in the server HTML. next/script adds it only
// after hydration. "<" is escaped so content cannot close the tag.
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
