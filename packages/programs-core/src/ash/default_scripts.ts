export const PROFILE = `# ash configuration file (default v2)
# This file is run at login.

persist --load

cat /etc/motd.txt
echo "OllieOS v$VERSION ($ENV)"
`;

export const RC = `# ash configuration file
# This file is run when a shell is created.

`;

// every default profile there has been. when changing PROFILE, add the old one here and bump the version in its comment, so that deleting the new lines doesn't turn it back into an old one
const OLD_PROFILES = [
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
    `# ash configuration file
# This file is run at login.

cat /etc/motd.txt
echo "OllieOS v$VERSION ($ENV)"
`,
];

/**
 * Whether a profile is an old default that was never edited, so it can be replaced with the new one.
 */
export const is_old_profile = (content: string): boolean => OLD_PROFILES.includes(content.replaceAll("\r\n", "\n"));
