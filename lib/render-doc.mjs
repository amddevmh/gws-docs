import { runGwsJson } from "./gws.mjs";

function escapeDriveQuery(value) {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

function headingStyle(level) {
  const normalized = Math.min(Math.max(level ?? 1, 1), 6);
  return `HEADING_${normalized}`;
}

function addLine(state, key, text) {
  const startIndex = state.cursor;
  const endIndex = startIndex + text.length;
  state.cursor = endIndex;
  state.text += text;
  state.ranges[key] = { startIndex, endIndex };
}

function addBlockList(state, prefix, items) {
  const ranges = [];
  for (const [index, item] of items.entries()) {
    const key = `${prefix}.${index}`;
    addLine(state, key, `${item}\n`);
    ranges.push(state.ranges[key]);
  }
  return ranges;
}

function buildRenderPlan(spec) {
  const state = {
    cursor: 1,
    text: "",
    ranges: {},
    requests: [],
  };

  addLine(state, "title", `${spec.title}\n`);
  if (spec.subtitle) addLine(state, "subtitle", `${spec.subtitle}\n`);
  addLine(state, "spacer.intro", "\n");

  spec.sections.forEach((section, sectionIndex) => {
    const headingKey = `section.${sectionIndex}.heading`;
    addLine(state, headingKey, `${section.heading}\n`);

    state.requests.push({
      updateParagraphStyle: {
        range: state.ranges[headingKey],
        paragraphStyle: { namedStyleType: headingStyle(section.level) },
        fields: "namedStyleType",
      },
    });

    section.blocks.forEach((block, blockIndex) => {
      const key = `section.${sectionIndex}.block.${blockIndex}`;

      if (block.type === "paragraph") {
        addLine(state, key, `${block.text}\n`);
        return;
      }

      if (block.type === "bullet_list" || block.type === "numbered_list") {
        const ranges = addBlockList(state, key, block.items);
        state.requests.push({
          createParagraphBullets: {
            range: {
              startIndex: ranges[0].startIndex,
              endIndex: ranges[ranges.length - 1].endIndex,
            },
            bulletPreset:
              block.type === "numbered_list"
                ? "NUMBERED_DECIMAL_ALPHA_ROMAN"
                : "BULLET_DISC_CIRCLE_SQUARE",
          },
        });
        return;
      }

      if (block.type === "key_value") {
        for (const [itemIndex, item] of block.items.entries()) {
          const lineKey = `${key}.${itemIndex}`;
          const text = `${item.label}: ${item.value}\n`;
          addLine(state, lineKey, text);
          state.requests.push({
            updateTextStyle: {
              range: {
                startIndex: state.ranges[lineKey].startIndex,
                endIndex: state.ranges[lineKey].startIndex + item.label.length + 1,
              },
              textStyle: { bold: true },
              fields: "bold",
            },
          });
        }
      }
    });

    addLine(state, `section.${sectionIndex}.spacer`, "\n");
  });

  state.requests.unshift({
    insertText: {
      location: { index: 1 },
      text: state.text,
    },
  });

  state.requests.push({
    updateParagraphStyle: {
      range: state.ranges.title,
      paragraphStyle: { namedStyleType: "TITLE", alignment: "CENTER" },
      fields: "namedStyleType,alignment",
    },
  });

  if (state.ranges.subtitle) {
    state.requests.push({
      updateParagraphStyle: {
        range: state.ranges.subtitle,
        paragraphStyle: { namedStyleType: "SUBTITLE", alignment: "CENTER" },
        fields: "namedStyleType,alignment",
      },
    });
  }

  return state.requests;
}

export function findFolderByName({ folderName, parentId = "root" }) {
  const q = [
    "mimeType = 'application/vnd.google-apps.folder'",
    `name = '${escapeDriveQuery(folderName)}'`,
    `'${escapeDriveQuery(parentId)}' in parents`,
    "trashed = false",
  ].join(" and ");

  const result = runGwsJson(
    ["drive", "files", "list", "--params", JSON.stringify({ q, pageSize: 10, fields: "files(id,name,parents)" })],
    `find folder ${folderName}`,
  );

  return result?.files?.[0] ?? null;
}

export function ensureFolder(destination) {
  if (destination.folderId) return destination.folderId;

  const existing = findFolderByName(destination);
  if (existing) return existing.id;

  const created = runGwsJson(
    [
      "drive",
      "files",
      "create",
      "--json",
      JSON.stringify({
        name: destination.folderName,
        mimeType: "application/vnd.google-apps.folder",
        parents: [destination.parentId ?? "root"],
      }),
    ],
    `create folder ${destination.folderName}`,
  );

  return created.id;
}

export function renderDoc(spec) {
  const folderId = ensureFolder(spec.destination);

  const created = runGwsJson(
    ["docs", "documents", "create", "--json", JSON.stringify({ title: spec.title })],
    `create doc ${spec.title}`,
  );

  const documentId = created.documentId;
  const requests = buildRenderPlan(spec);

  runGwsJson(
    [
      "docs",
      "documents",
      "batchUpdate",
      "--params",
      JSON.stringify({ documentId }),
      "--json",
      JSON.stringify({ requests }),
    ],
    `render doc ${spec.title}`,
  );

  runGwsJson(
    [
      "drive",
      "files",
      "update",
      "--params",
      JSON.stringify({
        fileId: documentId,
        addParents: folderId,
        removeParents: "root",
      }),
    ],
    `move doc ${spec.title}`,
  );

  return {
    documentId,
    folderId,
    title: spec.title,
    destination: spec.destination.folderId ? "existing-folder-id" : spec.destination.folderName,
  };
}
