// 256 everyday words. log2(256) is 8, so each word adds 8 bits.
// Keep the list at exactly 256 unique lowercase words; checks/self-test.mjs locks that.
export const WORDS = `
apple river stone cloud maple tiger ocean cedar piano lantern meadow comet willow amber falcon pebble
harbor birch canyon violet orchid jaguar kettle mirror cactus walnut pepper glacier sailor quartz bison thistle
copper linen prairie badger anchor barley fennel oyster pigeon scarlet nutmeg candle bridge forest honey
silver donkey marble rocket valley island spring castle yellow garden window basket circle planet market
dragon flower guitar hammer jacket kitten lemon monkey needle palace rabbit saddle turtle umbrella violin
wagon yogurt zebra acorn bagel crane daisy eagle feather goose heron igloo jelly koala ladder mango
nectar olive panda quilt raven storm trunk uncle vapor wheat xenon yacht zephyr brick chimney drawer engine
fabric gravel helmet insect jigsaw kernel lizard magnet napkin object parcel quarry ribbon socket temple velvet
wander zipper almond bakery cobweb dune ember flint grape hedge ivory jumbo kiwi lunar mossy noble
otter pixel quest ridge snare thyme ultra vivid whale yield zesty bluff coral drift elbow fjord
glyph haunt inbox jewel karma latch miner north oasis plump ranch shade twig ulcer woven youth
zinc arbor brook charm dwarf extra fancy giant hobby irony knack lobby melon nymph optic pasta
quart robin scalp toast usher vinyl witch zonal bloom crust dough eland frost gloom hoop
icing joint kiosk lotus manor ninja onion perch quill radon salsa tulip unity vigor wren
axiom blush cargo debut egg fog gyro halo iris judo knoll lyric motto nimbus owlet prism
relay scoop tango umber vault wombat yodel aroma blend crisp delta epoxy flora grit hazel
spruce clover horizon mustard cobalt
`.trim().split(/\s+/);
