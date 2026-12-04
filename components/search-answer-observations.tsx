import type { Audit } from "@/lib/types";
import { ReportDisclosure } from "./report-disclosure";
import { UiText } from "./ui-language";

export function SearchAnswerObservations({ audit, category }: { audit: Audit; category: "AEO" | "AIO" }) {
  const rows = audit.synthetic ? [] : (audit.rankings ?? []).flatMap(row => {
    const observation = category === "AEO" ? row.answers?.answerBox : row.answers?.aiOverview;
    return observation || row.error ? [{ row, observation }] : [];
  });
  return <ReportDisclosure title={<UiText text={category === "AEO" ? "Google answer box observations" : "Google AI Overview observations"} />}>
    <p className="muted"><UiText text="Search snapshots from SerpApi, separate from the content checks." /></p>
    {rows.length === 0 ? <p><UiText text="No answer surface observations were saved for this scan." /></p> :
      <ul>{rows.map(({ row, observation }, index) => <li key={index} className="audit-evidence-stat">
        <h3><bdi>{row.phrase}</bdi></h3>
        <small><time dateTime={row.checkedAt}><bdi>{row.checkedAt.slice(0, 16).replace("T", " ")} UTC</bdi></time> · <bdi>{row.context?.locationUsed ?? row.context?.requestedLocation ?? audit.config.country}</bdi> · <bdi>{audit.config.language}</bdi> · <bdi>{audit.config.device}</bdi></small>
        {!observation ? <p><UiText text="The search request failed before an answer could be checked." /></p> :
          observation.state === "observed" ? (observation.links.length
          ? <ul>{observation.links.map(link => <li key={link}><bdi>{link}</bdi></li>)}</ul>
          : <p><UiText text="No matching site link among the sources returned." /></p>)
          : <p><UiText text={observation.state === "not_returned" ? "This answer surface was not returned in the snapshot." : "Google result returned without readable source links."} /></p>}
      </li>)}</ul>}
  </ReportDisclosure>;
}
