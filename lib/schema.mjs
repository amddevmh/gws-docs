const SUPPORTED_BLOCKS = new Set([
  "paragraph",
  "bullet_list",
  "numbered_list",
  "key_value",
]);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function validateText(value, label) {
  assert(typeof value === "string" && value.trim(), `${label} must be a non-empty string`);
}

function validateItems(items, label) {
  assert(Array.isArray(items) && items.length > 0, `${label} must be a non-empty array`);
  for (const item of items) validateText(item, `${label} item`);
}

export function validateSpec(spec) {
  assert(spec && typeof spec === "object", "Spec must be an object");
  validateText(spec.title, "title");

  if (spec.subtitle != null) validateText(spec.subtitle, "subtitle");

  if (spec.destination != null) {
    assert(spec.destination && typeof spec.destination === "object", "destination must be an object");
    const { destination } = spec;
    assert(
      Boolean(destination.folderId) || Boolean(destination.folderName),
      "destination must include folderId or folderName",
    );
    if (destination.folderId != null) validateText(destination.folderId, "destination.folderId");
    if (destination.folderName != null) validateText(destination.folderName, "destination.folderName");
    if (destination.parentId != null) validateText(destination.parentId, "destination.parentId");
  }

  assert(Array.isArray(spec.sections) && spec.sections.length > 0, "sections must be a non-empty array");

  for (const [sectionIndex, section] of spec.sections.entries()) {
    assert(section && typeof section === "object", `section ${sectionIndex} must be an object`);
    validateText(section.heading, `section ${sectionIndex} heading`);
    if (section.level != null) {
      assert(
        Number.isInteger(section.level) && section.level >= 1 && section.level <= 6,
        `section ${sectionIndex} level must be an integer between 1 and 6`,
      );
    }
    assert(
      Array.isArray(section.blocks) && section.blocks.length > 0,
      `section ${sectionIndex} blocks must be a non-empty array`,
    );

    for (const [blockIndex, block] of section.blocks.entries()) {
      assert(block && typeof block === "object", `section ${sectionIndex} block ${blockIndex} must be an object`);
      assert(
        SUPPORTED_BLOCKS.has(block.type),
        `Unsupported block type "${block.type}" in section ${sectionIndex}`,
      );

      if (block.type === "paragraph") validateText(block.text, `section ${sectionIndex} paragraph`);
      if (block.type === "bullet_list" || block.type === "numbered_list") {
        validateItems(block.items, `section ${sectionIndex} ${block.type}`);
      }
      if (block.type === "key_value") {
        assert(
          Array.isArray(block.items) && block.items.length > 0,
          `section ${sectionIndex} key_value items must be a non-empty array`,
        );
        for (const [itemIndex, item] of block.items.entries()) {
          assert(item && typeof item === "object", `section ${sectionIndex} key_value item ${itemIndex} must be an object`);
          validateText(item.label, `section ${sectionIndex} key_value item ${itemIndex} label`);
          validateText(item.value, `section ${sectionIndex} key_value item ${itemIndex} value`);
        }
      }
    }
  }

  return spec;
}
