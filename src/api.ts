export const fetchHelpInfo = async () => {
  const res = await fetch("/api/help");
  if (!res.ok) throw new Error("Failed to fetch help API");
  return res.json();
};

export const fetchServerInfo = async () => {
  const res = await fetch("/api/info");
  if (!res.ok) throw new Error("Failed to fetch server info");
  return res.json();
};
