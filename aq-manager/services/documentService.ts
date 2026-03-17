
const MONTHS = [
    'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
    'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'
];

const NUMBER_WORDS: Record<number, string> = {
    0: 'zero', 1: 'uno', 2: 'due', 3: 'tre', 4: 'quattro', 5: 'cinque', 6: 'sei', 7: 'sette', 8: 'otto', 9: 'nove',
    10: 'dieci', 11: 'undici', 12: 'dodici', 13: 'tredici', 14: 'quattordici', 15: 'quindici', 16: 'sedici',
    17: 'diciassette', 18: 'diciotto', 19: 'diciannove', 20: 'venti', 21: 'ventuno', 22: 'ventidue', 23: 'ventitre',
    24: 'ventiquattro', 25: 'venticinque', 26: 'ventisei', 27: 'ventisette', 28: 'ventotto', 29: 'ventinove',
    30: 'trenta', 31: 'trentuno'
};

const convertYearToText = (year: number): string => {
    const yStr = year.toString();
    if (year === 2024) return "duemilaventiquattro";
    if (year === 2025) return "duemilaventicinque";
    if (year === 2026) return "duemilaventisei";
    if (year === 2027) return "duemilaventisette";
    if (year === 2028) return "duemilaventotto";
    return yStr; 
};

export const DateUtils = {
    convertDateToText: (dateStr: string) => {
        if (!dateStr) return { day: '...', month: '...', year: '...' };
        const d = new Date(dateStr);
        const day = d.getDate();
        const month = d.getMonth();
        const year = d.getFullYear();
    
        return {
            day: NUMBER_WORDS[day] || day.toString(),
            month: MONTHS[month]?.toLowerCase() || '...',
            year: convertYearToText(year)
        };
    },
    
    addDays: (dateStr: string | undefined, days: number): string => {
        if (!dateStr) return '';
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return '';
        d.setDate(d.getDate() + days);
        return d.toISOString().split('T')[0];
    }
};
