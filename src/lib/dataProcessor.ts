/**
 * CRITICAL LOGIC: Format unit based on x100, x1000, x10000 etc.
 */
export function processValue(value: bigint | string | number, unit: string): string {
    const numValue = Number(value);
    const baseUnit = unit.replace(/ x\d+/, '');

    if (unit.includes('x10000')) {
        // ⚠️ CRITICAL: x10000 MUST divide by 10000
        return (numValue / 10000).toFixed(4) + ' ' + baseUnit;
    }
    if (unit.includes('x1000')) {
        return (numValue / 1000).toFixed(3) + ' ' + baseUnit;
    }
    if (unit.includes('x100')) {
        // Voltage: 3 decimals by dividing 100
        return (numValue / 100).toFixed(3) + ' ' + baseUnit;
    }

    return `${numValue} ${unit}`;
}

export function processNumericValue(value: bigint | string | number, unit: string): number {
    const numValue = Number(value);

    if (unit.includes('x10000')) return numValue / 10000;
    if (unit.includes('x1000')) return numValue / 1000;
    if (unit.includes('x100')) return numValue / 100;

    return numValue;
}

/**
 * Field name formatting - CRITICAL FORMATTING RULES
 * Convert snake_case to Title Case
 */
export function formatFieldName(fieldName: string): string {
    return fieldName
        .split('_')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ');
}

/**
 * Calculate moving average for an array of numbers
 */
export function calculateMovingAverage(data: any[], key: string, windowSize: number = 3) {
    return data.map((point, index, array) => {
        const newPoint = { ...point };

        let sum = 0;
        let count = 0;

        const start = Math.max(0, index - Math.floor(windowSize / 2));
        const end = Math.min(array.length - 1, index + Math.floor(windowSize / 2));

        for (let i = start; i <= end; i++) {
            if (array[i][key] !== null && array[i][key] !== undefined) {
                sum += array[i][key];
                count++;
            }
        }

        if (count > 0) {
            newPoint[`${key}Smoothed`] = sum / count;
        } else {
            newPoint[`${key}Smoothed`] = null;
        }

        return newPoint;
    });
}

