export const imageFileExtentions = [
  "jpg",
  "jpeg",
  "png",
  "gif",
  "webp",
  "bmp",
  "avif",
  "ico",
  "svg",
];

const videoFileExtensionsBrowserPlayable = [
  "mp4",
  "m4v",
  "webm",
  "mov",
  "ogv",
  "3gp",
];
const videoFileExtensionsBrowserNonPlayable = [
  "avi",
  "wmv",
  "flv",
  "mkv",
  "mpeg",
  "mts",
];

export const videoFileExtentions = {
  browserPlayable: videoFileExtensionsBrowserPlayable,
  browserNonPlayable: videoFileExtensionsBrowserNonPlayable,
  all: [
    ...videoFileExtensionsBrowserPlayable,
    ...videoFileExtensionsBrowserNonPlayable,
  ],
};

const audioBrowserPlayable = ["mp3", "wav", "ogg", "m4a"];
const audioBrowserNonPlayable = ["wma"];

export const audioFileExtentions = {
  browserPlayable: audioBrowserPlayable,
  browserNonPlayable: audioBrowserNonPlayable,
  all: [...audioBrowserPlayable, ...audioBrowserNonPlayable],
};

export const zipFileExtentions = ["zip", "rar", "7z", "tar", "gz", "iso"];

export const wordFileExtentions = ["doc", "docx", "odt", "abw"];

export const excelFileExtentions = ["xls", "xlsx"];

export const powerPointFileExtentions = ["ppt", "pptx"];

export const pdfFileExtentions = ["pdf"];

export const textFileExtentions = ["txt", "csv", "rtf"];

export const ebookFileExtentions = ["epub", "mobi", "azw", "fb2"];

export const defaultSupportedMimeTypes = new Map<string, string>([
  ["image/*", "image/*"],
  ["video/*", "video/*"],
  ["audio/*", "audio/*"],
  ["text/plain", "text/plain"],
  ["text/csv", "text/csv"],
  ["application/pdf", "application/pdf"],
  ["application/msword", "application/msword"],
  ["application/vnd.ms-excel", "application/vnd.ms-excel"],
  ["application/vnd.ms-powerpoint", "application/vnd.ms-powerpoint"],
  ["application/rtf", "application/rtf"],
  [
    "application/vnd.oasis.opendocument.text",
    "application/vnd.oasis.opendocument.text",
  ],
  [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ],
  [
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ],
  ["application/x-abiword", "application/x-abiword"],
]);

export const provisionableMimeTypes = new Map<
  string,
  {
    extension: string;
    mimeType: string;
  }
>([
  [
    "application/x-freearc",
    { extension: "arc", mimeType: "application/x-freearc" },
  ],
  [
    "application/vnd.amazon.ebook",
    { extension: "azw", mimeType: "application/vnd.amazon.ebook" },
  ],
  [
    "application/octet-stream",
    { extension: "bin", mimeType: "application/octet-stream" },
  ],
  ["application/x-bzip", { extension: "bz", mimeType: "application/x-bzip" }],
  [
    "application/x-bzip2",
    { extension: "bz2", mimeType: "application/x-bzip2" },
  ],
  ["application/x-cdf", { extension: "cda", mimeType: "application/x-cdf" }],
  ["application/x-csh", { extension: "csh", mimeType: "application/x-csh" }],
  ["text/css", { extension: "css", mimeType: "text/css" }],
  [
    "application/vnd.ms-fontobject",
    { extension: "eot", mimeType: "application/vnd.ms-fontobject" },
  ],
  [
    "application/epub+zip",
    { extension: "epub", mimeType: "application/epub+zip" },
  ],
  ["application/gzip", { extension: "gz", mimeType: "application/gzip" }],
  ["application/x-gzip", { extension: "gz", mimeType: "application/x-gzip" }],
  ["text/html", { extension: "htm", mimeType: "text/html" }],
  ["text/html", { extension: "html", mimeType: "text/html" }],
  ["text/calendar", { extension: "ics", mimeType: "text/calendar" }],
  [
    "application/java-archive",
    { extension: "jar", mimeType: "application/java-archive" },
  ],
  ["text/javascript", { extension: "js", mimeType: "text/javascript" }],
  ["application/json", { extension: "json", mimeType: "application/json" }],
  [
    "application/ld+json",
    { extension: "jsonld", mimeType: "application/ld+json" },
  ],
  ["text/markdown", { extension: "md", mimeType: "text/markdown" }],
  ["text/javascript", { extension: "mjs", mimeType: "text/javascript" }],
  [
    "application/vnd.apple.installer+xml",
    { extension: "mpkg", mimeType: "application/vnd.apple.installer+xml" },
  ],
  [
    "application/vnd.oasis.opendocument.presentation",
    {
      extension: "odp",
      mimeType: "application/vnd.oasis.opendocument.presentation",
    },
  ],
  [
    "application/vnd.oasis.opendocument.spreadsheet",
    {
      extension: "ods",
      mimeType: "application/vnd.oasis.opendocument.spreadsheet",
    },
  ],
  ["application/ogg", { extension: "ogx", mimeType: "application/ogg" }],
  ["font/otf", { extension: "otf", mimeType: "font/otf" }],
  [
    "application/x-httpd-php",
    { extension: "php", mimeType: "application/x-httpd-php" },
  ],
  [
    "application/vnd.rar",
    { extension: "rar", mimeType: "application/vnd.rar" },
  ],
  ["application/x-sh", { extension: "sh", mimeType: "application/x-sh" }],
  ["application/x-tar", { extension: "tar", mimeType: "application/x-tar" }],
  ["font/ttf", { extension: "ttf", mimeType: "font/ttf" }],
  [
    "application/vnd.visio",
    { extension: "vsd", mimeType: "application/vnd.visio" },
  ],
  ["font/woff", { extension: "woff", mimeType: "font/woff" }],
  ["font/woff2", { extension: "woff2", mimeType: "font/woff2" }],
  [
    "application/xhtml+xml",
    { extension: "xhtml", mimeType: "application/xhtml+xml" },
  ],
  ["application/xml", { extension: "xml", mimeType: "application/xml" }],
  [
    "application/vnd.mozilla.xul+xml",
    { extension: "xul", mimeType: "application/vnd.mozilla.xul+xml" },
  ],
  ["application/zip", { extension: "zip", mimeType: "application/zip" }],
  [
    "application/x-zip-compressed",
    { extension: "zip", mimeType: "application/x-zip-compressed" },
  ],
  [
    "application/x-7z-compressed",
    { extension: "7z", mimeType: "application/x-7z-compressed" },
  ],
]);
