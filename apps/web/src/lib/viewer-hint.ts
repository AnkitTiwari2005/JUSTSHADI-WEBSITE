export const VIEWER_HINT_KEY = "js_viewer";

/**
 * Runs before the page is painted (see the root layout), so a returning member never sees a flash of "Register Free".
 * It only reads a harmless remembered label; what a member may actually do is always decided by the server.
 */
export const VIEWER_HINT_SCRIPT = `try{var v=localStorage.getItem("${VIEWER_HINT_KEY}");if(v==="member"||v==="staff")document.documentElement.setAttribute("data-viewer",v)}catch(e){}`;
