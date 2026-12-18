import {createRoot} from "react-dom/client";
import Home from "./app/page";
import "./app/globals.css";
// Home always launches in writing mode. In-app history restores its own scroll offsets.
history.scrollRestoration="manual";
window.scrollTo(0,0);
createRoot(document.getElementById("root")!).render(<Home/>);

import {installOffline} from './lib/offline';
if(import.meta.env.PROD)void installOffline();
