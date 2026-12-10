import React, {useState} from 'react';

// Click-to-load embed for Google Drive files/folders, Slides and published Docs.
// Works only when the file is shared as "anyone with the link"; the Open link always works.
export default function Embed({src, href, title, height = 480, note}) {
  const [on, setOn] = useState(false);
  return (
    <figure className="emb">
      {on ? (
        <iframe src={src} title={title} style={{height}} loading="lazy" allowFullScreen />
      ) : (
        <button className="emb__poster" style={{height: Math.min(height, 220)}} onClick={() => setOn(true)}>
          <span className="emb__title">{title}</span>
          <span className="emb__hint">Show it here</span>
        </button>
      )}
      <figcaption className="vid__cap">
        {note && <span className="vid__note">{note}</span>}
        <a className="vid__out" href={href} target="_blank" rel="noopener noreferrer">Open in a new tab ↗</a>
        {on && <span className="vid__note">Blank or "access denied"? The file isn't shared publicly. Use the link instead.</span>}
      </figcaption>
    </figure>
  );
}
