import React, {useEffect, useRef, useState} from 'react';
import Layout from '@theme/Layout';
import BrowserOnly from '@docusaurus/BrowserOnly';
import useBaseUrl from '@docusaurus/useBaseUrl';

// The walkthrough is plain JavaScript and three.js. It only loads on this page, with its models from static/tuner.
function Tuner() {
  const host = useRef(null);
  const base = useBaseUrl('/tuner/');
  const [state, setState] = useState('loading');
  useEffect(() => {
    let stop, gone = false;
    const load = async (name) => {
      const r = await fetch(base + name);
      if (!r.ok) throw new Error(`${name}: ${r.status}`);
      return r.arrayBuffer();
    };
    import('../tuner/app.js')
      .then(({mount}) => { if (!gone) { stop = mount(host.current, {load, pic: (n) => `${base}pic-${n}.webp`}); setState('ready'); } })
      .catch((e) => { console.error(e); if (!gone) setState('failed'); });
    return () => { gone = true; stop?.(); };
  }, [base]);
  return (
    <>
      {state === 'loading' && <p style={{padding: 24}}>Opening the workshop…</p>}
      {state === 'failed' && <p style={{padding: 24}}>The walkthrough could not start. Reload the page, or try a current version of Chrome, Edge, Firefox or Safari.</p>}
      <div ref={host} style={{height: '100%'}} />
    </>
  );
}

export default function TunerSim() {
  return (
    <Layout title="Phoenix Tuner X walkthrough" description="Learn Phoenix Tuner X click by click on a simulated FRC robot in 3D: devices, plots, tuning, the swerve and elevator generators, and logs." noFooter>
      <main style={{height: 'calc(100dvh - var(--ifm-navbar-height))', minHeight: 420, overflow: 'hidden'}}>
        <BrowserOnly fallback={<p style={{padding: 24}}>Opening the workshop…</p>}>{() => <Tuner />}</BrowserOnly>
      </main>
    </Layout>
  );
}
