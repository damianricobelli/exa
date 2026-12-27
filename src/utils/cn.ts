import { extendTailwindMerge } from "tailwind-merge";

export default extendTailwindMerge({
  extend: {
    theme: {
      text: [
        "large-title",
        "title",
        "title2",
        "title3",
        "headline",
        "callout",
        "subheadline",
        "footnote",
        "caption",
        "caption2",
      ],
    },
  },
});
