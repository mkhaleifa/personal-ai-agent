export class RunCancelledError extends Error {
    constructor(message = "Run was cancelled") {
        super(message);
        this.name = "RunCancelledError";
    }
}