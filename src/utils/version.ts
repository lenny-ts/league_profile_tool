interface ParsedVersion {
    core: number[];
    prerelease: string[];
}

function parseVersion(raw: string): ParsedVersion | null {
    const trimmed = raw.trim().replace(/^v/i, '');
    if (!trimmed) return null;

    const withoutBuild = trimmed.split('+', 1)[0] ?? '';
    const dashIndex = withoutBuild.indexOf('-');
    const coreStr = dashIndex === -1 ? withoutBuild : withoutBuild.slice(0, dashIndex);
    const preStr = dashIndex === -1 ? '' : withoutBuild.slice(dashIndex + 1);

    if (!coreStr) return null;
    const coreParts = coreStr.split('.');
    const core: number[] = [];
    for (const part of coreParts) {
        if (!/^\d+$/.test(part)) return null;
        core.push(Number(part));
    }

    const prerelease = preStr ? preStr.split('.').filter(Boolean) : [];
    return { core, prerelease };
}

function comparePrerelease(a: string[], b: string[]): number {
    if (a.length === 0 && b.length === 0) return 0;
    if (a.length === 0) return 1;
    if (b.length === 0) return -1;

    const len = Math.max(a.length, b.length);
    for (let i = 0; i < len; i++) {
        const left = a[i];
        const right = b[i];
        if (left === undefined) return -1;
        if (right === undefined) return 1;
        if (left === right) continue;

        const leftNum = /^\d+$/.test(left);
        const rightNum = /^\d+$/.test(right);
        if (leftNum && rightNum) {
            return Number(left) < Number(right) ? -1 : 1;
        }
        if (leftNum !== rightNum) {
            return leftNum ? -1 : 1;
        }
        return left < right ? -1 : 1;
    }
    return 0;
}

export function compareVersions(a: string, b: string): number | null {
    const parsedA = parseVersion(a);
    const parsedB = parseVersion(b);
    if (!parsedA || !parsedB) return null;

    const len = Math.max(parsedA.core.length, parsedB.core.length);
    for (let i = 0; i < len; i++) {
        const left = parsedA.core[i] ?? 0;
        const right = parsedB.core[i] ?? 0;
        if (left !== right) return left < right ? -1 : 1;
    }

    return comparePrerelease(parsedA.prerelease, parsedB.prerelease);
}

export function isUpdateAvailable(clientVersion: string, latestVersion: string): boolean {
    if (!clientVersion || !latestVersion) return false;
    const cmp = compareVersions(clientVersion, latestVersion);
    return cmp !== null && cmp < 0;
}
