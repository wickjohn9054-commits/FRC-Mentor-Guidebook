import React, {useEffect, useRef, useState} from 'react';
import Layout from '@theme/Layout';
import BrowserOnly from '@docusaurus/BrowserOnly';
import useBaseUrl from '@docusaurus/useBaseUrl';

// The walkthrough is plain JavaScript and three.js. It only loads on this page. Elastic itself runs in a frame, from static/elastic.
function Elastic() {
  const host = useRef(null);
  const base = useBaseUrl('/');
  const [state, setState] = useState('loading');
  useEffect(() => {
    let stop, gone = false;
    const load = async (name) => {
      const r = await fetch(`${base}elastic-scene/${name}`);
      if (!r.ok) throw new Error(`${name}: ${r.status}`);
      return r.arrayBuffer();
    };
    Promise.all([import('../elastic/app.js'), import('../elastic/stage.js')])
      .then(([{mount}, {Stage}]) => { if (!gone) { stop = mount(host.current, {base, Stage: /nostage/.test(window.location.search) ? null : Stage, load}); setState('ready'); } })
      .catch((e) => { console.error(e); if (!gone) setState('failed'); });
    return () => { gone = true; stop?.(); };
  }, [base]);
  return (
    <>
      {state === 'loading' && <p style={{padding: 24}}>Opening the driver station…</p>}
      {state === 'failed' && <p style={{padding: 24}}>The walkthrough could not start. Reload the page, or try a current version of Chrome, Edge, Firefox or Safari.</p>}
      <div ref={host} style={{height: '100%'}} />
    </>
  );
}

export default function ElasticSim() {
  return (
    <Layout title="Elastic dashboard walkthrough" description="Learn the Elastic dashboard click by click with a simulated FRC robot in 3D: every widget, tabs, cameras, PID tuning, autos, layouts, notifications and the driver laptop." noFooter>
      <main style={{height: 'calc(100dvh - var(--ifm-navbar-height))', minHeight: 420, overflow: 'hidden'}}>
        <BrowserOnly fallback={<p style={{padding: 24}}>Opening the driver station…</p>}>{() => <Elastic />}</BrowserOnly>
      </main>
    </Layout>
  );
}
