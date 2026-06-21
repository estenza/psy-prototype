import { Mark, mergeAttributes } from "@tiptap/core";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    caption: {
      setCaption: () => ReturnType;
      toggleCaption: () => ReturnType;
      unsetCaption: () => ReturnType;
    };
  }
}

export const CaptionMark = Mark.create({
  name: "caption",

  inclusive: true,

  parseHTML() {
    return [{ tag: 'span[data-caption="true"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, { "data-caption": "true" }),
      0,
    ];
  },

  addCommands() {
    return {
      setCaption:
        () =>
        ({ commands }) =>
          commands.setMark(this.name),
      toggleCaption:
        () =>
        ({ commands }) =>
          commands.toggleMark(this.name),
      unsetCaption:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },
});
