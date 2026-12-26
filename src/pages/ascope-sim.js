import React, {useEffect, useRef} from 'react';
import Layout from '@theme/Layout';
import useBaseUrl from '@docusaurus/useBaseUrl';

// The walkthrough is a page of its own in static/ascope, because AdvantageScope's
// windows need their own frames. A link such as /ascope-sim#swerve/2 opens that step.
export default function AscopeSim() {
  const frame = useRef(null);
  const src = useBaseUrl('/ascope/index.html');
  useEffect(() => {
    frame.current.src = src + window.location.hash;
  }, [src]);
  return (
    <Layout title="AdvantageScope walkthrough" description="Learn AdvantageScope click by click, in the real program, on a simulated FRC robot: logs, graphs, the 2D and 3D field, swerve, live data, custom robot models, XR and fault finding." noFooter>
      <main style={{height: 'calc(100dvh - var(--ifm-navbar-height))', minHeight: 420, overflow: 'hidden'}}>
        <iframe ref={frame} title="AdvantageScope walkthrough" allow="fullscreen; clipboard-write" style={{display: 'block', width: '100%', height: '100%', border: 0}} />
      </main>
    </Layout>
  );
}
