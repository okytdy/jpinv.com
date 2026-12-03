(() => {
  const hash = location.hash;
  if (/^#ir-[a-z0-9-]+$/i.test(hash)) location.replace("/ir-tools/corrections/" + hash);
})();
