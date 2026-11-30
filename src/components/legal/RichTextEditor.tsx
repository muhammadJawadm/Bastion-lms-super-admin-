import { useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import {
  FaBold, FaItalic, FaUnderline, FaStrikethrough, FaListUl, FaListOl, FaQuoteRight,
  FaLink, FaUnlink, FaImage, FaUndo, FaRedo, FaMinus, FaRemoveFormat,
} from "react-icons/fa";
import { uploadFile, errorMessage } from "../../lib/api";
import { Spinner } from "../ui/States";

interface RichTextEditorProps {
  // Initial HTML. Remount the editor (change its `key`) to load a different document.
  initialHtml: string;
  onChange: (html: string) => void;
  // Called once with the editor's normalised HTML, so "unsaved changes" compares like with like.
  onReady?: (html: string) => void;
  disabled?: boolean;
}

function ToolButton({ onClick, active, disabled, title, children }: {
  onClick: () => void; active?: boolean; disabled?: boolean; title: string; children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()} // keep the editor's selection
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      aria-pressed={active}
      className={`flex h-8 min-w-8 items-center justify-center rounded-md px-1.5 text-xs font-semibold transition-colors disabled:opacity-30 ${
        active ? "bg-blue-100 text-blue-700" : "text-gray-600 hover:bg-gray-100"
      }`}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <span className="mx-1 h-5 w-px bg-gray-200" />;
}

function Toolbar({ editor, disabled }: { editor: Editor; disabled?: boolean }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Re-render the toolbar when the active marks/nodes change.
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h1: e.isActive("heading", { level: 1 }),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      link: e.isActive("link"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();

  const setLink = () => {
    const prev = (editor.getAttributes("link").href as string | undefined) ?? "";
    const url = window.prompt("Link URL (https://…)", prev);
    if (url === null) return;
    if (url.trim() === "") { chain().extendMarkRange("link").unsetLink().run(); return; }
    if (!/^(https?:\/\/|mailto:)/i.test(url.trim())) { window.alert("Use a full link starting with https:// or mailto:"); return; }
    chain().extendMarkRange("link").setLink({ href: url.trim() }).run();
  };

  // Images go to Cloudinary via POST /uploads — never embedded as base64.
  const onPickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) { setUploadError("Choose an image file."); return; }
    setUploading(true);
    setUploadError(null);
    try {
      const url = await uploadFile(file);
      chain().setImage({ src: url, alt: file.name.replace(/\.[^.]+$/, "") }).run();
    } catch (err) {
      setUploadError(`Image upload failed: ${errorMessage(err)}`);
    }
    setUploading(false);
  };

  const off = disabled || uploading;

  return (
    <div className="border-b border-gray-200 bg-gray-50/70">
      <div className="flex flex-wrap items-center gap-0.5 px-2 py-1.5">
        <ToolButton title="Heading 1" active={s.h1} disabled={off} onClick={() => chain().toggleHeading({ level: 1 }).run()}>H1</ToolButton>
        <ToolButton title="Heading 2" active={s.h2} disabled={off} onClick={() => chain().toggleHeading({ level: 2 }).run()}>H2</ToolButton>
        <ToolButton title="Heading 3" active={s.h3} disabled={off} onClick={() => chain().toggleHeading({ level: 3 }).run()}>H3</ToolButton>
        <Divider />
        <ToolButton title="Bold" active={s.bold} disabled={off} onClick={() => chain().toggleBold().run()}><FaBold size={11} /></ToolButton>
        <ToolButton title="Italic" active={s.italic} disabled={off} onClick={() => chain().toggleItalic().run()}><FaItalic size={11} /></ToolButton>
        <ToolButton title="Underline" active={s.underline} disabled={off} onClick={() => chain().toggleUnderline().run()}><FaUnderline size={11} /></ToolButton>
        <ToolButton title="Strikethrough" active={s.strike} disabled={off} onClick={() => chain().toggleStrike().run()}><FaStrikethrough size={11} /></ToolButton>
        <Divider />
        <ToolButton title="Bulleted list" active={s.bullet} disabled={off} onClick={() => chain().toggleBulletList().run()}><FaListUl size={12} /></ToolButton>
        <ToolButton title="Numbered list" active={s.ordered} disabled={off} onClick={() => chain().toggleOrderedList().run()}><FaListOl size={12} /></ToolButton>
        <ToolButton title="Quote" active={s.quote} disabled={off} onClick={() => chain().toggleBlockquote().run()}><FaQuoteRight size={11} /></ToolButton>
        <ToolButton title="Divider line" disabled={off} onClick={() => chain().setHorizontalRule().run()}><FaMinus size={11} /></ToolButton>
        <Divider />
        <ToolButton title="Add or edit link" active={s.link} disabled={off} onClick={setLink}><FaLink size={11} /></ToolButton>
        <ToolButton title="Remove link" disabled={off || !s.link} onClick={() => chain().extendMarkRange("link").unsetLink().run()}><FaUnlink size={11} /></ToolButton>
        <ToolButton title="Insert image" disabled={off} onClick={() => fileRef.current?.click()}>
          {uploading ? <Spinner className="text-blue-500" /> : <FaImage size={12} />}
        </ToolButton>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickImage} />
        <ToolButton title="Clear formatting" disabled={off} onClick={() => chain().unsetAllMarks().clearNodes().run()}><FaRemoveFormat size={12} /></ToolButton>
        <Divider />
        <ToolButton title="Undo" disabled={off || !s.canUndo} onClick={() => chain().undo().run()}><FaUndo size={11} /></ToolButton>
        <ToolButton title="Redo" disabled={off || !s.canRedo} onClick={() => chain().redo().run()}><FaRedo size={11} /></ToolButton>
      </div>
      {uploadError && <p className="px-3 pb-2 text-xs text-red-600">{uploadError}</p>}
    </div>
  );
}

export function RichTextEditor({ initialHtml, onChange, onReady, disabled }: RichTextEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: { openOnClick: false, autolink: true, protocols: ["https", "http", "mailto"] },
      }),
      // allowBase64: false — pasted data: images are dropped; use the image button instead.
      Image.configure({ allowBase64: false }),
    ],
    content: initialHtml,
    editable: !disabled,
    immediatelyRender: false,
    editorProps: {
      attributes: { class: "legal-content min-h-[360px] px-5 py-4 outline-none" },
    },
    onCreate: ({ editor: e }) => onReady?.(e.getHTML()),
    onUpdate: ({ editor: e }) => onChange(e.getHTML()),
  });

  if (!editor) return <div className="min-h-[400px] rounded-xl border border-gray-200 bg-white" />;

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100">
      <Toolbar editor={editor} disabled={disabled} />
      <EditorContent editor={editor} />
    </div>
  );
}
