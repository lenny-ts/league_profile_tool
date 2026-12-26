interface ParsedVersion {
    core: string[];
    prerelease: string[];
}

function parseVersion(raw: string): ParsedVersion | null {
    const match = /^v?((?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2})(?:-([\da-z-]+(?:\.[\da-z-]+)*))?(?:\+[\da-z-]+(?:\.[\da-z-]+)*)?$/i.exec(raw.trim());
    if (!match) return null;

    const [, version, suffix] = match;
    const prerelease = suffix?.split('.') ?? [];
    if (prerelease.some(part => /^0\d+$/.test(part))) return null;
    return { core: version.split('.'), prerelease };
}

function compareDigits(left: string, right: string): number {
    if (left.length !== right.length) return left.length - right.length;
    return left === right ? 0 : left < right ? -1 : 1;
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
            return compareDigits(left, right);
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

    for (let i = 0; i < parsedA.core.length; i++) {
        const order = compareDigits(parsedA.core[i], parsedB.core[i]);
        if (order !== 0) return order;
    }

    return comparePrerelease(parsedA.prerelease, parsedB.prerelease);
}

export function isUpdateAvailable(clientVersion: string, latestVersion: string): boolean {
    if (!clientVersion || !latestVersion) return false;
    const cmp = compareVersions(clientVersion, latestVersion);
    return cmp !== null && cmp < 0;
}
