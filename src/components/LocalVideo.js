import React from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';

// A video hosted in static/. <LocalVideo src="/video/x.mp4" poster="/video/x.jpg" title="..." note="..." />
export default function LocalVideo({src, poster, title, note}) {
  const url = useBaseUrl(src);
  return (
    <figure className="vid">
      <div className="vid__frame"><video className="vid__local" controls playsInline preload="none" poster={useBaseUrl(poster)} src={url} aria-label={title} /></div>
      <figcaption className="vid__cap"><span className="vid__title">{title}</span>{note && <span className="vid__note">{note}</span>}<a className="vid__out" href={url} download>Download</a></figcaption>
    </figure>
  );
}
