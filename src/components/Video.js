import React, {useState} from 'react';

// Click-to-play video. Loads nothing from YouTube/Vimeo until clicked (fast pages, no tracking until play).
// <Video yt="ID" title="..." start={0} />  ·  <Video pl="PLAYLIST_ID" title="..." />  ·  <Video vimeo="ID" title="..." />
export default function Video({yt, pl, vimeo, title, by, start, note, compact}) {
  const [on, setOn] = useState(false);
  let src, href, thumb;
  if (yt) {
    src = `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0${start ? `&start=${start}` : ''}`;
    href = `https://www.youtube.com/watch?v=${yt}${start ? `&t=${start}` : ''}`;
    thumb = `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`;
  } else if (pl) {
    src = `https://www.youtube-nocookie.com/embed/videoseries?list=${pl}&autoplay=1&rel=0`;
    href = pl.startsWith('UU') ? `https://www.youtube.com/playlist?list=${pl}` : `https://www.youtube.com/playlist?list=${pl}`;
  } else if (vimeo) {
    src = `https://player.vimeo.com/video/${vimeo}?autoplay=1`;
    href = `https://vimeo.com/${vimeo}`;
  }
  const kind = pl ? 'Playlist' : vimeo ? 'Vimeo' : 'Video';
  return (
    <figure className={`vid ${compact ? 'vid--compact' : ''}`}>
      <div className="vid__frame">
        {on ? (
          <iframe src={src} title={title} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen />
        ) : (
          <button className="vid__poster" onClick={() => setOn(true)} aria-label={`Play: ${title}`}
            style={thumb ? {backgroundImage: `url(${thumb})`} : undefined}>
            {!thumb && <span className="vid__pltitle">{title}</span>}
            <span className="vid__play" aria-hidden="true"><svg viewBox="0 0 68 48" width="68" height="48"><path d="M66.5 7.7a8.5 8.5 0 0 0-6-6C55.3.3 34 .3 34 .3s-21.3 0-26.5 1.4a8.5 8.5 0 0 0-6 6C.1 13 .1 24 .1 24s0 11 1.4 16.3a8.5 8.5 0 0 0 6 6C12.7 47.7 34 47.7 34 47.7s21.3 0 26.5-1.4a8.5 8.5 0 0 0 6-6C67.9 35 67.9 24 67.9 24s0-11-1.4-16.3z" fill="currentColor"/><path d="M45 24 27 14v20" fill="#fff"/></svg></span>
            <span className="vid__kind">{kind}</span>
          </button>
        )}
      </div>
      <figcaption className="vid__cap">
        <span className="vid__title">{title}</span>
        {by && <span className="vid__by"> · {by}</span>}
        {note && <span className="vid__note">{note}</span>}
        <a className="vid__out" href={href} target="_blank" rel="noopener noreferrer">Open on {vimeo ? 'Vimeo' : 'YouTube'} ↗</a>
      </figcaption>
    </figure>
  );
}
