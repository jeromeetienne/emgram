import chalk from 'chalk';

export class Reporter {
	static info(message: string): void {
		process.stdout.write(`${message}\n`);
	}

	static success(message: string): void {
		process.stdout.write(`${chalk.green('✓')} ${message}\n`);
	}

	static warn(message: string): void {
		process.stderr.write(`${chalk.yellow('warning')} ${message}\n`);
	}

	static error(message: string): void {
		process.stderr.write(`${chalk.red('error')} ${message}\n`);
	}

	static json(value: unknown): void {
		process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
	}
}
