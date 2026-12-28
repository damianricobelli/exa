export default function searchText(...fields: (null | string | undefined)[]) {
  return fields
    .join(" ")
    .normalize("NFD")
    .replaceAll(/\p{Diacritic}/gu, "")
    .trim()
    .toLowerCase();
}
