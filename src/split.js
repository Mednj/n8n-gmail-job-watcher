// One line per application to update (the same job can be tracked twice).
return $input.all().flatMap((item, index) => item.json.update.map(change => ({
  json: { ...change, text: item.json.text, mail: index }, pairedItem: { item: index },
})));
