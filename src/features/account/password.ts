export const shortest = 8;

export const passwordTip = `${shortest} characters or more. Three random words work well.`;
export const longest = 128;

/** The ones people guess first. All eight characters or more, because shorter ones are refused anyway. */
const common = new Set(
  '12345678 123456789 1234567890 0123456789 87654321 987654321 11111111 00000000 12341234 11223344 123123123 password password1 password12 password123 passw0rd p@ssw0rd p@ssword password! password1! qwertyui qwertyuiop qwerty12 qwerty123 qwerty1234 1q2w3e4r 1q2w3e4r5t 1qaz2wsx zaq12wsx asdfghjk asdfghjkl zxcvbnm1 abcd1234 abc12345 abcdefgh a1b2c3d4 iloveyou iloveyou1 sunshine princess princess1 football football1 baseball baseball1 superman batman123 trustno1 whatever starwars pokemon1 michael1 jennifer jordan23 charlie1 computer internet samsung1 welcome1 welcome123 letmein1 letmein123 admin123 administrator changeme changeme1 monkey123 dragon123 master123 shadow123 freedom1 liverpool chelsea1 blessing blessing1 godisgood jesus123 adquests adquests1 adquests123 paymenow paymenow1 paymenow123 paymenowai adquests adquests1'.split(' '),
);

const easy = 'That one’s easy to guess. Try three random words.';

/** Says what's wrong with a new password, or null when it's fine. No rules about symbols: length is what makes it strong. */
export function passwordProblem(password: string, email = ''): string | null {
  const clean = password.normalize('NFKC');
  if ([...clean].length < shortest) return `Use at least ${shortest} characters.`;
  if (clean.length > longest) return `Keep it under ${longest} characters.`;
  const plain = clean.toLowerCase().trim();
  const mail = email.trim().toLowerCase();
  if (common.has(plain) || new Set(plain).size < 4) return easy;
  if (mail && (plain === mail || plain === mail.split('@')[0])) return 'Don’t use your email as your password.';
  return null;
}
