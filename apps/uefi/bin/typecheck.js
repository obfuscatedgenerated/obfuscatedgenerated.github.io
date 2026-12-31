// only reports errors in src-os. the shared packages mention browser apis that uefi doesn't have, and are already checked by the root
import path from "node:path";

import ts from "typescript";

process.chdir(path.resolve(import.meta.dirname, ".."));

const host = {...ts.sys, onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
        throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"));
    }};
const {fileNames, options, errors} = ts.getParsedCommandLineOfConfigFile("tsconfig.json", {}, host);
const program = ts.createProgram(fileNames, options);

const own_files = program.getSourceFiles().filter(({fileName}) => path.resolve(fileName).startsWith(path.resolve("src-os") + path.sep));
const diagnostics = [
    ...errors,
    ...program.getGlobalDiagnostics(),
    ...own_files.flatMap((file) => [...program.getSyntacticDiagnostics(file), ...program.getSemanticDiagnostics(file)]),
];

if (diagnostics.length > 0) {
    console.error(ts.formatDiagnosticsWithColorAndContext(diagnostics, {
        getCanonicalFileName: (file_name) => file_name,
        getCurrentDirectory: () => process.cwd(),
        getNewLine: () => "\n",
    }));

    process.exitCode = 1;
}
