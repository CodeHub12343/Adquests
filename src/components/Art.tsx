import Image, { type ImageProps, type StaticImageData } from 'next/image';
import bank from '../../public/art/bank.webp';
import bell from '../../public/art/bell.webp';
import bottleGold from '../../public/art/bottle-gold.webp';
import bottle from '../../public/art/bottle.webp';
import canGreen from '../../public/art/can-green.webp';
import can from '../../public/art/can.webp';
import carBlue from '../../public/art/car-blue.webp';
import car from '../../public/art/car.webp';
import deviceOrange from '../../public/art/device-orange.webp';
import device from '../../public/art/device.webp';
import gem from '../../public/art/gem.webp';
import headOpen from '../../public/art/head-open.webp';
import head from '../../public/art/head.webp';
import lens from '../../public/art/lens.webp';
import lock from '../../public/art/lock.webp';
import mail from '../../public/art/mail.webp';
import mega from '../../public/art/mega.webp';
import moonAmber from '../../public/art/moon-amber.svg';
import moonAzure from '../../public/art/moon-azure.svg';
import moonCopper from '../../public/art/moon-copper.svg';
import moonGreen from '../../public/art/moon-green.svg';
import moonLime from '../../public/art/moon-lime.svg';
import moonMagenta from '../../public/art/moon-magenta.svg';
import moonPink from '../../public/art/moon-pink.svg';
import moonRed from '../../public/art/moon-red.svg';
import moonTeal from '../../public/art/moon-teal.svg';
import moonViolet from '../../public/art/moon-violet.svg';
import phones from '../../public/art/phones.webp';
import pin from '../../public/art/pin.webp';
import planetBig from '../../public/art/planet-big.svg';
import planet from '../../public/art/planet.svg';
import rankBronze from '../../public/art/rank-bronze.webp';
import rankDiamond from '../../public/art/rank-diamond.webp';
import rankExplorer from '../../public/art/rank-explorer.webp';
import rankGold from '../../public/art/rank-gold.webp';
import rankPlatinum from '../../public/art/rank-platinum.webp';
import rankSilver from '../../public/art/rank-silver.webp';
import robot from '../../public/art/robot.webp';
import rocket from '../../public/art/rocket.webp';
import scales from '../../public/art/scales.webp';
import shield from '../../public/art/shield.webp';
import shoeBlue from '../../public/art/shoe-blue.webp';
import shoe from '../../public/art/shoe.webp';
import smile from '../../public/art/smile.webp';
import stamp from '../../public/art/stamp.webp';
import target from '../../public/art/target.webp';
import wave from '../../public/art/wave.webp';
import watching from '../../public/art/watching.webp';

/** The 3D artwork. Add a picture here once and use it anywhere by name. */
const library = {
  bank,
  bell,
  bottle,
  bottleGold,
  can,
  canGreen,
  car,
  carBlue,
  device,
  deviceOrange,
  gem,
  head,
  headOpen,
  lens,
  lock,
  mail,
  mega,
  moonAmber,
  moonAzure,
  moonCopper,
  moonGreen,
  moonLime,
  moonMagenta,
  moonPink,
  moonRed,
  moonTeal,
  moonViolet,
  phones,
  pin,
  planet,
  planetBig,
  rankBronze,
  rankDiamond,
  rankExplorer,
  rankGold,
  rankPlatinum,
  rankSilver,
  robot,
  rocket,
  scales,
  shield,
  shoe,
  shoeBlue,
  smile,
  stamp,
  target,
  wave,
  watching,
} satisfies Record<string, StaticImageData>;

export type ArtName = keyof typeof library;

type Props = Omit<ImageProps, 'src' | 'width' | 'height' | 'fill'> & {
  name: ArtName;
  /** How wide it's shown, in pixels. */
  width: number;
};

/** The address of a picture, for drawing it somewhere other than the page. */
export const artAddress = (name: ArtName) => library[name].src;

export function Art({ name, width, style, ...rest }: Props) {
  const picture = library[name];
  const height = Math.round((width * picture.height) / picture.width);
  return <Image src={picture} width={width} height={height} draggable={false} style={{ width, height, ...style }} {...rest} />;
}
