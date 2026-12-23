export function isPublicDemoHost(host: string | null | undefined) {
  if (process.env.DEMO_MODE !== "true" || !host || !process.env.DEMO_PUBLIC_HOST) {
    return false;
  }

  const normalize = (value: string) => value.trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
  return normalize(host) === normalize(process.env.DEMO_PUBLIC_HOST);
}

export function isPublicDemoBrowser() {
  return typeof document !== "undefined"
    && document.documentElement.dataset.demoPublic === "true";
}
