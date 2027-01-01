export const PROFILE = `# ash configuration file (default v4)
# This file is run at login.

cat /etc/motd.txt
echo "OllieOS v$VERSION ($ENV)"

if test exists /bin/changelog.js
    persist --load CHANGELOG_SEEN
    if test $VERSION > $CHANGELOG_SEEN
        echo
        echo "A new version has released since last login:"

        changelog
        persist CHANGELOG_SEEN $VERSION
    end
end

`;

export const RC = `# ash configuration file (default v2)
# This file is run when a shell is created.

persist --load
`;

// every default there has been. when changing PROFILE or RC, add the old one here and put a new version in its comment, so that deleting the new lines doesn't turn it back into an old one

export const OLD_PROFILES = [
    `# ash configuration file (default v3)
# This file is run at login.

cat /etc/motd.txt
echo "OllieOS v$VERSION ($ENV)"

if test exists /bin/changelog.json
    persist --load CHANGELOG_SEEN
    if test $VERSION > $CHANGELOG_SEEN
        echo
        echo "A new version has released since last login:"

        changelog
        persist CHANGELOG_SEEN $VERSION
    end
end

`,
    `# ash configuration file (default v2)
# This file is run at login.

cat /etc/motd.txt
echo "OllieOS v$VERSION ($ENV)"

persist --load CHANGELOG_SEEN
if test $VERSION > $CHANGELOG_SEEN
    echo
    echo "A new version has released since last login:"

    changelog
    persist CHANGELOG_SEEN $VERSION
end

`,
    `# ash configuration file
# This file is run at login.

cat /etc/motd.txt
echo "OllieOS v$VERSION ($ENV)"
`,

    `# OllieOS configuration file
# This file is run when the OS starts.

`,
    `# OllieOS configuration file
# This file is run when the OS starts.

cat /etc/motd.txt
`,
    `# OllieOS configuration file
# This file is run when the OS starts (before mounting /usr/bin).

cat /etc/motd.txt
`,
    `# OllieOS configuration file
# This file is run when the OS starts (before mounting /usr/bin).

cat /etc/motd.txt
echo "OllieOS v$VERSION ($ENV)"
`,
    `# OllieOS configuration file
# This file is run when the TTY starts.

cat /etc/motd.txt
echo "OllieOS v$VERSION ($ENV)"
`,
];

export const OLD_RCS = [
    `# OllieOS configuration file
# This file is run when the shell starts.

`,
    `# OllieOS configuration file
# This file is run when a shell is created.

`,
    `# OllieOS configuration file
# This file is run when a shell is created (after mounting /usr/bin).

`,
    `# ash configuration file
# This file is run when a shell is created.

`,
];

/**
 * Whether a script is an old default that was never edited, so it can be replaced with the new one.
 */
export const is_old_default = (content: string, old_defaults: string[]): boolean => old_defaults.includes(content.replaceAll("\r\n", "\n"));
