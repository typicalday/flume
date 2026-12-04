const cases = [
  {
    name: 'valid message',
    body: '{"message":"  hello   Owenflow  "}',
    status: 200,
    result: { message: 'hello Owenflow', words: 2 },
  },
  {
    name: 'schema-invalid message',
    body: '{"message":"  "}',
    status: 400,
    result: { error: 'Expected a nonblank message of at most 4096 characters.' },
  },
  {
    name: 'malformed JSON',
    body: '{oops',
    status: 400,
    result: { error: 'Expected a JSON request body.' },
  },
];

export default {
  async test(_controller, { APP }) {
    for (const { name, body, status, result } of cases) {
      const response = await APP.fetch('https://owenflow.test/normalize', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
      });
      const actual = await response.json();
      const received = Object.entries(actual).sort();
      const expected = Object.entries(result).sort();
      if (response.status !== status || JSON.stringify(received) !== JSON.stringify(expected)) {
        throw new Error(`${name}: expected HTTP ${status} ${JSON.stringify(result)}, received HTTP ${response.status} ${JSON.stringify(actual)}`);
      }
      console.log(`POST /normalize, ${name}: HTTP ${status}`);
    }
  },
};
