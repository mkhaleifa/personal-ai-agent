export function isPersonalMemoryQuestion(query: string): boolean {
    return /\b(my\s+(?:new\s+)?name|what\s+is\s+my\s+name|what's\s+my\s+name|my\s+goal|my\s+goals|my\s+project|my\s+projects|my\s+preferences?|what\s+do\s+you\s+know\s+about\s+me|what\s+am\s+i\s+working\s+on|what\s+do\s+i\s+want|what\s+did\s+i\s+say\s+i\s+wanted|who\s+am\s+i)\b|(?:اسمي|اسمي الجديد|هدفي|أهدافي|اهدافي|مشروعي|مشاريعي|تفضيلاتي|أنا مين|انا مين|أنا بعمل إيه|انا بعمل ايه)/iu.test(query);
}
