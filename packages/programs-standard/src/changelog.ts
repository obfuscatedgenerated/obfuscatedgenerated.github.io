import changelog from "../../../CHANGELOG.md?raw";
import {parse_changelog} from "@ollieos/lib/changelog";
import {ANSI} from "@ollieos/lib/ansi";
import {parse_args} from "@ollieos/lib/args";
import {render_markdown} from "@ollieos/lib/markdown";
import type {Program} from "@ollieos/kernel/types";

import {parse as parse_semver} from "semver";
import {helper_completion_options} from "@ollieos/lib/completion_helpers";

export default {
    name: "changelog",
    description: "Shows the latest, specific, or all changelog entries.",
    usage_suffix: "[-h] [latest|all|<version>]",
    arg_descriptions: {
        "latest|all|<version>": "The version to show. If omitted, shows the latest. It will round down patch versions unless they have a specific entry.",
    },
    compat: "3.0.0",
    completion: async (data) => {
        if (data.arg_index > 0) {
            return [];
        }

        // leaves out 0.x, as it isn't a version that can be asked for
        const versions = parse_changelog(changelog)
            .map((entry) => entry.version)
            .filter((version) => parse_semver(version) !== null);

        return helper_completion_options(["latest", "all", ...versions])(data);
    },
    main: async (data) => {
        // extract from data to make code less verbose
        const { kernel, term } = data;

        // extract from ANSI to make code less verbose
        const { PREFABS, STYLE } = ANSI;

        const {positionals, exit_code} = await parse_args(data);
        if (exit_code !== null) {
            return exit_code;
        }

        let should_show = "latest";
        if (positionals.length > 0) {
            should_show = positionals[0];
        }

        if (should_show === "all") {
            const entries = parse_changelog(changelog);
            for (const entry of entries) {
                term.writeln(render_markdown(`## ${entry.version}: ${entry.name}\n\n${entry.content}`, term.cols));
                term.write("\n-------------------------------\n\n");
            }

            return 0;
        }

        const latest = kernel.get_env_info().version;
        if (should_show === "latest") {
            should_show = latest;
        }

        const semver = parse_semver(should_show);
        if (!semver) {
            term.writeln(`${PREFABS.error}Invalid version: ${should_show}${STYLE.reset_all}`);
            return 1;
        }

        if (semver.compare(latest) > 0) {
            term.writeln(`${PREFABS.error}Version ${should_show} is newer than the current version ${latest}.${STYLE.reset_all}`);
            return 1;
        }

        // if an exact version is found in the changelog, we're done
        const entries = parse_changelog(changelog);
        const exact_entry = entries.find((entry) => entry.version === should_show);
        if (exact_entry) {
            term.writeln(render_markdown(`## ${exact_entry.version}: ${exact_entry.name}\n\n${exact_entry.content}`, term.cols));
            return 0;
        }

        // if not, attempt to round down the patch version only (i.e. step backwards until a changelog entry is found so long as major and minor versions match)
        let rounded_version = `${semver.major}.${semver.minor}.${semver.patch}`;
        while (semver.patch > 0) {
            semver.patch--;
            rounded_version = `${semver.major}.${semver.minor}.${semver.patch}`;

            const rounded_entry = entries.find((ent) => ent.version === rounded_version);
            if (rounded_entry) {
                term.writeln(render_markdown(`## ${rounded_entry.version}: ${rounded_entry.name}\n\n${rounded_entry.content}`, term.cols));
                return 0;
            }
        }

        term.writeln(`No changelog entry found for version ${should_show}.`);
        return 0;
    }
} satisfies Program;
