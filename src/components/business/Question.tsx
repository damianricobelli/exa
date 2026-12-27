import React, { useState } from "react";
import { View } from "react-native";

import Article from "./Article";
import InfoSheet from "../shared/InfoSheet";
import Row from "../shared/Row";
import Text from "../shared/Text";

export default function Question({
  answer,
  article,
  more,
  question,
}: {
  answer: string;
  article: string;
  more: string;
  question: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Row
        title={question}
        onPress={() => {
          setOpen(true);
        }}
      />
      <InfoSheet
        open={open}
        title={question}
        onClose={() => {
          setOpen(false);
        }}
      >
        <Text subHeadline className="text-muted">
          {answer}
        </Text>
        <View className="pb-2">
          <Article id={article} label={more} />
        </View>
      </InfoSheet>
    </>
  );
}
