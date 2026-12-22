import type { PolicySection } from "@/lib/privacy-policy";

/** The policy's text; each site gives its own look to the headings and text. */
export function PolicySections({
  sections,
  headingClassName,
  textClassName,
}: {
  sections: PolicySection[];
  headingClassName: string;
  textClassName: string;
}) {
  return (
    <div className="space-y-8">
      {sections.map((section) => {
        // A lead-in ending with a colon stands above the list it introduces.
        const paragraphs = section.paragraphs ?? [];
        const lead = paragraphs[0]?.endsWith(":") ? paragraphs.slice(0, 1) : [];
        const rest = paragraphs.slice(lead.length);
        return (
          <section key={section.title}>
            <h2 className={headingClassName}>{section.title}</h2>
            <div className={`mt-3 space-y-3 ${textClassName}`}>
              {lead.map((text) => (
                <p key={text}>{text}</p>
              ))}
              {section.items ? (
                <ul className="list-disc space-y-1.5 pl-5">
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : null}
              {rest.map((text) => (
                <p key={text}>{text}</p>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
