import { seedOf } from "@mark1russell7/rigor-generators";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ANONYMOUS_HOME_NAMES, findHomeFolders, redactHomeFolders } from "./redact.ts";

// The conventions check refuses a tracked file with the home folder of a user, this file too. Thus each input joins
// its folder to its name at run time: the source text has no home folder.
const LINUX = "/home/";
const MAC = "/Users/";
const WINDOWS = "C:\\Users\\";
const WINDOWS_JSON = "D:\\\\Users\\\\";
const WINDOWS_SLASH = "c:/users/";
const WINDOWS_MIXED = "e:\\USERS/";
const DRIVES = ["/mnt/c/Users/", "/c/Users/", "/D/Users/", "/cygdrive/c/Users/"];
const VAR = "/var/home/";
const FOLDERS = [LINUX, MAC, WINDOWS, WINDOWS_JSON, WINDOWS_SLASH, WINDOWS_MIXED, ...DRIVES, VAR];

describe("redactHomeFolders", () => {
  it("puts <user> in place of the name in each form of a home folder", () => {
    expect(redactHomeFolders(`PS ${LINUX}alex/src> make`)).toBe("PS /home/<user>/src> make");
    expect(redactHomeFolders(`open ${MAC}blair/Library`)).toBe("open /Users/<user>/Library");
    expect(redactHomeFolders(`at ${WINDOWS}casey\\AppData`)).toBe("at C:\\Users\\<user>\\AppData");
    expect(redactHomeFolders(`"path": "${WINDOWS_JSON}dana\\\\x"`)).toBe('"path": "D:\\\\Users\\\\<user>\\\\x"');
    expect(redactHomeFolders(`${WINDOWS_SLASH}eden/x`)).toBe("c:/users/<user>/x");
    expect(redactHomeFolders(`${WINDOWS_MIXED}flynn\\x`)).toBe("e:\\USERS/<user>\\x");
    expect(redactHomeFolders(`file:///${"C:/Users/"}gray/notes.txt`)).toBe("file:///C:/Users/<user>/notes.txt");
  });

  it("keeps each name that names no person, in each form and in each case", () => {
    // Only a Windows folder has names with a space. The next test reads `all users`
    const names = ANONYMOUS_HOME_NAMES.filter((name) => !name.includes(" "));
    expect(names).toHaveLength(ANONYMOUS_HOME_NAMES.length - 1);
    for (const folder of FOLDERS) {
      for (const name of names) {
        const text = `${folder}${name}/work`;
        expect(redactHomeFolders(text)).toBe(text);
        expect(redactHomeFolders(text.toUpperCase().replace("/USERS/", "/Users/").replace("/HOME/", "/home/"))).not.toContain("<user>");
      }
    }
  });

  it("reads a Windows name with spaces when the path goes on after it", () => {
    for (const [home, slash] of [[WINDOWS, "\\"], [WINDOWS_JSON, "\\\\"], [WINDOWS_SLASH, "/"]] as const) {
      expect(redactHomeFolders(`cd ${home}ada example${slash}src`)).toBe(`cd ${home}<user>${slash}src`);
      expect(redactHomeFolders(`cd ${home}ada van der berg${slash}src`)).toBe(`cd ${home}<user>${slash}src`);
      for (const kept of ["All Users", "runner", "runner and x", "..."]) expect(redactHomeFolders(`cd ${home}${kept}${slash}src`), kept).toBe(`cd ${home}${kept}${slash}src`);
      // With no separator after the words, or with a line end, the name is the first word
      expect(redactHomeFolders(`${home}ada is here`)).toBe(`${home}<user> is here`);
      expect(redactHomeFolders(`${home}ada\nb${slash}src`)).toBe(`${home}<user>\nb${slash}src`);
    }
    expect(redactHomeFolders(`${WINDOWS}ada and ${LINUX}blair`)).toBe(`${WINDOWS}<user> and ${LINUX}<user>`);
    expect(redactHomeFolders(`${LINUX}ada example/src`)).toBe(`${LINUX}<user> example/src`);
  });

  it("does not count the periods at the end of a name that names no person", () => {
    for (const home of FOLDERS) {
      for (const name of ["runner.", "ubuntu...", "...", "."]) expect(redactHomeFolders(`It is in ${home}${name}`)).toBe(`It is in ${home}${name}`);
      expect(redactHomeFolders(`It is in ${home}ada.`)).toBe(`It is in ${home}<user>`);
    }
  });

  it("takes linear time for a long text of repeated parts", () => {
    for (const part of [WINDOWS, `${WINDOWS}a `, "a ", `${LINUX}a`, `${WINDOWS}a b c d `, "."]) expect(findHomeFolders(`${WINDOWS}${part.repeat(50_000)}`).length, part).toBeGreaterThanOrEqual(0);
  });

  it("replaces the full name, also with a dot, a hyphen, an underscore or digits", () => {
    for (const name of ["alex.smith", "alex-smith", "alex_smith", "alex2", "A.Lex-9"]) {
      for (const folder of FOLDERS) expect(redactHomeFolders(`${folder}${name}/x`)).toBe(`${folder}<user>/x`);
    }
  });

  it("replaces a home folder at the start and at the end of the text", () => {
    expect(redactHomeFolders(`${LINUX}hana`)).toBe("/home/<user>");
    expect(redactHomeFolders(`${WINDOWS}ira is the folder`)).toBe("C:\\Users\\<user> is the folder");
    expect(redactHomeFolders(`the folder is ${MAC}jules`)).toBe("the folder is /Users/<user>");
  });

  it("replaces each home folder of a text that holds many", () => {
    const text = `${LINUX}kai and ${MAC}lee, then "${WINDOWS}max" and ${LINUX}runner`;
    expect(redactHomeFolders(text)).toBe('/home/<user> and /Users/<user>, then "C:\\Users\\<user>" and /home/runner');
  });

  it("stops a name at a character that a path does not have", () => {
    for (const end of [":", '"', "'", "`", "<", ">", "|", "*", "?", "%", "$", "(", ")", "{", "}", "[", "]", ",", ";", " ", "\t", "\n"]) {
      expect(redactHomeFolders(`${LINUX}nia${end}x`)).toBe(`/home/<user>${end}x`);
    }
  });

  it("finds a folder after the name of a folder that it replaces", () => {
    expect(redactHomeFolders(`${LINUX}omar${LINUX}pat`)).toBe("/home/<user>/home/<user>");
    expect(redactHomeFolders(`${WINDOWS}quinn${MAC}reese`)).toBe("C:\\Users\\<user>/Users/<user>");
    expect(redactHomeFolders(`${LINUX}runner${LINUX}sam`)).toBe(`/home/runner${LINUX}sam`);
  });

  it("gives one mark for a Windows folder that holds the macOS form", () => {
    expect(redactHomeFolders(`${"C:/Users/"}tess`)).toBe("C:/Users/<user>");
    expect(findHomeFolders(`${"C:/Users/"}tess`)).toHaveLength(1);
  });

  it("finds a Windows folder in WSL, Git Bash and Cygwin, and a folder below /var", () => {
    for (const home of [...DRIVES, VAR]) {
      expect(redactHomeFolders(`${home}alex/src`)).toBe(`${home}<user>/src`);
      expect(redactHomeFolders(`cd "${home}alex" && ls ${home}runner`)).toBe(`cd "${home}<user>" && ls ${home}runner`);
      // The span starts at the first folder of the path.
      expect(findHomeFolders(`ls ${home}alex`)).toEqual([{ start: 3, nameStart: 3 + home.length, end: 7 + home.length, name: "alex" }]);
      expect(redactHomeFolders(`${LINUX}blair${home}alex`)).toBe(`/home/<user>${home}<user>`);
    }
    // The name `mnt` is a user here, so the folder after it is a drive folder in the two passes.
    const twice = `${LINUX}mnt/c${MAC}alex`;
    expect(redactHomeFolders(twice)).toBe("/home/<user>/c/Users/<user>");
    expect(redactHomeFolders(redactHomeFolders(twice))).toBe(redactHomeFolders(twice));
  });

  it("changes no text that only looks like a home folder", () => {
    for (const text of [
      `~/c${MAC}uma`,
      `docs/mnt/c${MAC}uma`,
      `x/cygdrive/c${MAC}uma`,
      `/data/c${MAC}uma`,
      `/cd${MAC}uma`,
      `/mnt/cd${MAC}uma`,
      `/mnt/1${MAC}uma`,
      `/mnt/c${LINUX}uma`,
      `/c${LINUX}uma`,
      `/var${MAC}uma`,
      `my/var${LINUX}uma`,
      `/srv${LINUX}uma`,
      `~${LINUX}uma`,
      `a.b${LINUX}uma`,
      `x${MAC}uma`,
      `my-app${LINUX}uma`,
      "/homes/uma",
      "/users/uma",
      "/home",
      "/home/",
      "/home/ uma",
      "/home/<user>/x",
      "C:\\Program Files\\uma",
      "C:\\Users",
      "C:\\Users\\",
      `xC:\\Users\\${"uma"}`,
      "C:Users\\uma",
      `C%3A%5CUsers%5C${"uma"}`,
      `%2Fhome%2F${"uma"}`,
    ]) {
      expect(redactHomeFolders(text)).toBe(text);
    }
  });

  it("puts the mark of the options as text, and keeps the names of the option anonymous", () => {
    expect(redactHomeFolders(`${LINUX}vic and ${LINUX}build`, { mark: "$&", anonymous: ["BUILD"] })).toBe(`/home/$& and ${LINUX}build`);
  });

  it("changes nothing on a second pass", () => {
    const text = `${LINUX}wren${LINUX}xan and ${WINDOWS}yael\\x`;
    expect(redactHomeFolders(redactHomeFolders(text))).toBe(redactHomeFolders(text));
  });
});

describe("findHomeFolders", () => {
  it("gives the span of each folder and of its name", () => {
    const text = `cd ${WINDOWS}zed && ls ${LINUX}ada.b/x`;
    expect(findHomeFolders(text)).toEqual([
      { start: 3, nameStart: 12, end: 15, name: "zed" },
      { start: 22, nameStart: 28, end: 33, name: "ada.b" },
    ]);
  });

  it("gives an empty list for a text with no home folder of a person", () => {
    expect(findHomeFolders("")).toEqual([]);
    expect(findHomeFolders(`${LINUX}ubuntu and ${MAC}Shared`)).toEqual([]);
  });
});

const anonymous = new Set(ANONYMOUS_HOME_NAMES);
const personName = fc.stringMatching(/^[A-Za-z][A-Za-z0-9._-]{1,11}$/).filter((name) => !anonymous.has(name.toLowerCase().replace(/\.+$/, "")));
const folder = fc.constantFrom(...FOLDERS);
const piece = fc.oneof(fc.string({ maxLength: 6 }), fc.constantFrom(...FOLDERS, "/mnt", "/c", "/cygdrive", "/var", "/", "\\", " ", ":", "~", ".", "<user>", "runner"), personName);
const text = fc.array(piece, { maxLength: 14 }).map((pieces) => pieces.join(""));

describe("the properties of redactHomeFolders", () => {
  it("gives a text with no home folder of a person, and a second pass changes nothing", async () => {
    await fc.assert(
      fc.property(text, (input) => {
        const once = redactHomeFolders(input);
        expect(findHomeFolders(once)).toEqual([]);
        expect(redactHomeFolders(once)).toBe(once);
      }),
      { seed: seedOf("text/redact-home/twice"), numRuns: 1000 },
    );
  });

  it("never keeps the name of a person in a home folder", async () => {
    const end = fc.constantFrom("", "/src", "\\src", " end", '"', ":1");
    await fc.assert(
      fc.property(text, folder, personName, end, (before, home, name, after) => {
        expect(redactHomeFolders(`${before} ${home}${name}${after}`).endsWith(` ${home}<user>${after}`)).toBe(true);
      }),
      { seed: seedOf("text/redact-home/name"), numRuns: 1000 },
    );
  });
});
