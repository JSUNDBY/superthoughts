// www.superthoughts.com -> superthoughts.com, one permanent redirect that keeps the path and query (2026-11-29).
// Its own Worker because the site Worker serves files before its script runs, so it cannot see the host first.
export default {
  fetch(request) {
    const url = new URL(request.url);
    return Response.redirect(`https://superthoughts.com${url.pathname}${url.search}`, 301);
  },
};
